import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { execute, queryOne } from './db.ts';
import type { FarmerProfile } from './types.ts';

export const SESSION_COOKIE_NAME = 'agrosense_session';
const SESSION_TTL_DAYS = 7;

export interface AuthenticatedRequest extends Request {
  farmer?: FarmerProfile;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function createSession(farmerId: number): { rawToken: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const expiresAt = expires.toISOString();

  execute('DELETE FROM sessions WHERE expires_at < ?', [new Date().toISOString()]);
  execute(
    'INSERT INTO sessions (farmer_id, token_hash, expires_at) VALUES (?, ?, ?)',
    [farmerId, tokenHash, expiresAt]
  );

  return { rawToken, expiresAt };
}

export function revokeSession(tokenHash: string): void {
  execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      map[key] = decodeURIComponent(value);
    } catch {
      map[key] = value;
    }
  }
  return map;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

  const maxAge = SESSION_TTL_DAYS * 24 * 60 * 60;
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    // Plain HTTP local fallback still avoids SameSite=Lax issues by preferring Bearer token in client memory
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict`
    );
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`
    );
  }
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length > 0) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function mapFarmerRow(row: Record<string, unknown>): FarmerProfile {
  return {
    id: Number(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name || ''),
    phone: String(row.phone || ''),
    farmName: String(row.farm_name || ''),
    farmAreaAcres: row.farm_area_acres === null || row.farm_area_acres === undefined ? null : Number(row.farm_area_acres),
    primaryCountry: String(row.primary_country || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  // CSRF check for cookie-authenticated state-changing requests
  const method = req.method.toUpperCase();
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const xrw = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    let originOk = false;
    if (typeof origin === 'string' && forwardedHost) {
      try {
        originOk = new URL(origin).host === forwardedHost.split(',')[0].trim();
      } catch {
        originOk = false;
      }
    }
    if (xrw !== 'AgroSense' && !originOk) {
      res.status(403).json({ error: 'Request verification failed. Please reload and try again.' });
      return;
    }
  }

  const tokenHash = hashSessionToken(token);
  const row = queryOne<Record<string, unknown>>(
    `SELECT f.* FROM sessions s
     INNER JOIN farmer_profiles f ON f.id = s.farmer_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    [tokenHash, new Date().toISOString()]
  );

  if (!row) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  req.farmer = mapFarmerRow(row);
  req.sessionTokenHash = tokenHash;
  next();
}

export { mapFarmerRow };
