import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { execute, initDatabase, queryAll, queryOne, UPLOADS_DIR } from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  mapFarmerRow,
  requireAuth,
  revokeSession,
  setSessionCookie,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { searchLocations } from './server/services/geocoding.ts';
import { fetchAndStoreHistoricalRainfall, getRainfallAnalysis } from './server/services/rainfall.ts';
import { runCropRecommendationEngine } from './server/services/recommender.ts';
import {
  SOIL_TYPES,
  WEATHER_TYPES,
  type AgriculturalLocation,
  type CropRecord,
  type CultivationDetails,
  type RecommendationHistoryRecord,
  type SoilCertificate,
  type SoilDetails,
  type SoilType,
  type WeatherType,
} from './server/types.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_CERT_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CERT_BYTES },
});

function detectSafeFileType(buffer: Buffer, originalName: string): { ext: string; mime: string } | null {
  const lowerExt = path.extname(originalName).toLowerCase();
  if (buffer.length < 4) return null;

  // PDF: %PDF
  if (
    lowerExt === '.pdf' &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return { ext: '.pdf', mime: 'application/pdf' };
  }

  // JPEG: FF D8 FF
  if (
    (lowerExt === '.jpg' || lowerExt === '.jpeg') &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47
  if (
    lowerExt === '.png' &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: '.png', mime: 'image/png' };
  }

  return null;
}

function mapSoilRow(r: Record<string, unknown>): SoilDetails {
  return {
    id: Number(r.id),
    farmerId: Number(r.farmer_id),
    soilType: String(r.soil_type) as SoilType,
    ph: r.ph === null || r.ph === undefined ? null : Number(r.ph),
    nitrogen: r.nitrogen === null || r.nitrogen === undefined ? null : Number(r.nitrogen),
    phosphorus: r.phosphorus === null || r.phosphorus === undefined ? null : Number(r.phosphorus),
    potassium: r.potassium === null || r.potassium === undefined ? null : Number(r.potassium),
    sampleDate: r.sample_date ? String(r.sample_date) : null,
    notes: String(r.notes || ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapCertRow(r: Record<string, unknown>): SoilCertificate {
  return {
    id: Number(r.id),
    farmerId: Number(r.farmer_id),
    originalName: String(r.original_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    labName: String(r.lab_name || ''),
    testDate: r.test_date ? String(r.test_date) : null,
    notes: String(r.notes || ''),
    uploadedAt: String(r.uploaded_at),
  };
}

function mapLocationRow(r: Record<string, unknown>): AgriculturalLocation {
  return {
    id: Number(r.id),
    farmerId: Number(r.farmer_id),
    country: String(r.country),
    state: String(r.state || ''),
    district: String(r.district || ''),
    cityVillage: String(r.city_village),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    elevation: r.elevation === null || r.elevation === undefined ? null : Number(r.elevation),
    timezone: String(r.timezone || 'UTC'),
    source: String(r.source || 'Open-Meteo Geocoding'),
    createdAt: String(r.created_at),
  };
}

function mapCultivationRow(r: Record<string, unknown>): CultivationDetails {
  return {
    id: Number(r.id),
    farmerId: Number(r.farmer_id),
    weatherType: String(r.weather_type) as WeatherType,
    startMonth: Number(r.start_month),
    endMonth: Number(r.end_month),
    createdAt: String(r.created_at),
  };
}

function mapCropRow(r: Record<string, unknown>): CropRecord {
  return {
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    scientificName: String(r.scientific_name),
    category: String(r.category),
    imageUrl: r.image_url ? String(r.image_url) : null,
    description: String(r.description),
    suitableSoils: JSON.parse(String(r.suitable_soils_json)) as SoilType[],
    phMin: Number(r.ph_min),
    phMax: Number(r.ph_max),
    minNitrogen: Number(r.min_nitrogen),
    minPhosphorus: Number(r.min_phosphorus),
    minPotassium: Number(r.min_potassium),
    rainfallMinMm: Number(r.rainfall_min_mm),
    rainfallMaxMm: Number(r.rainfall_max_mm),
    optimalSeasons: JSON.parse(String(r.optimal_seasons_json)) as string[],
    optimalMonths: JSON.parse(String(r.optimal_months_json)) as number[],
    suitableWeather: JSON.parse(String(r.suitable_weather_json)) as WeatherType[],
    waterRequirement: String(r.water_requirement),
    temperatureRange: String(r.temperature_range),
    durationDays: String(r.duration_days),
    fertilizerGuidance: String(r.fertilizer_guidance),
    commonPests: String(r.common_pests),
    preventivePractices: String(r.preventive_practices),
    referenceSource: String(r.reference_source),
  };
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
}

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(30, 'Username must be at most 30 characters.')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, underscores, dots, or hyphens.'),
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.'),
  fullName: z.string().trim().max(100).optional().default(''),
  farmName: z.string().trim().max(120).optional().default(''),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().max(100),
  phone: z.string().trim().max(30),
  farmName: z.string().trim().max(120),
  farmAreaAcres: z.preprocess(parseOptionalNumber, z.number().min(0).max(1000000).nullable()),
  primaryCountry: z.string().trim().max(80),
});

const soilSchema = z.object({
  soilType: z.enum(SOIL_TYPES as [SoilType, ...SoilType[]]),
  ph: z.preprocess(parseOptionalNumber, z.number().min(0, 'pH must be between 0 and 14.').max(14, 'pH must be between 0 and 14.').nullable()),
  nitrogen: z.preprocess(parseOptionalNumber, z.number().min(0).max(2000).nullable()),
  phosphorus: z.preprocess(parseOptionalNumber, z.number().min(0).max(2000).nullable()),
  potassium: z.preprocess(parseOptionalNumber, z.number().min(0).max(2000).nullable()),
  sampleDate: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(500).optional().default(''),
});

const locationSaveSchema = z.object({
  country: z.string().trim().min(1, 'Country is required.').max(100),
  state: z.string().trim().max(100).optional().default(''),
  district: z.string().trim().max(100).optional().default(''),
  cityVillage: z.string().trim().min(1, 'City or village name is required.').max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  elevation: z.number().nullable().optional().default(null),
  timezone: z.string().trim().max(80).optional().default('UTC'),
  source: z.string().trim().max(100).optional().default('Open-Meteo Geocoding API'),
});

const cultivationSchema = z.object({
  weatherType: z.enum(WEATHER_TYPES as [WeatherType, ...WeatherType[]]),
  startMonth: z.number().int().min(1).max(12),
  endMonth: z.number().int().min(1).max(12),
});

async function startServer() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---------------- PUBLIC CROP CATALOG ----------------
  app.get('/api/crops', (_req: Request, res: Response) => {
    const rows = queryAll<Record<string, unknown>>('SELECT * FROM crops ORDER BY name ASC');
    res.json({ crops: rows.map(mapCropRow) });
  });

  app.get('/api/crops/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const row = queryOne<Record<string, unknown>>('SELECT * FROM crops WHERE slug = ?', [slug]);
    if (!row) {
      res.status(404).json({ error: 'Crop not found.' });
      return;
    }
    res.json({ crop: mapCropRow(row) });
  });

  // ---------------- AUTHENTICATION ----------------
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }

    const { username, email, password, fullName, farmName } = parsed.data;
    const existing = queryOne<{ id: number }>(
      'SELECT id FROM farmer_profiles WHERE username = ? OR email = ?',
      [username, email]
    );
    if (existing) {
      res.status(409).json({ error: 'An account with that username or email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const result = execute(
      `INSERT INTO farmer_profiles (username, email, password_hash, full_name, farm_name)
       VALUES (?, ?, ?, ?, ?)`,
      [username, email.toLowerCase(), passwordHash, fullName, farmName]
    );

    const farmerRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM farmer_profiles WHERE id = ?',
      [result.lastInsertRowId]
    )!;
    const session = createSession(result.lastInsertRowId);
    setSessionCookie(req, res, session.rawToken);

    res.status(201).json({
      farmer: mapFarmerRow(farmerRow),
      token: session.rawToken,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
      return;
    }

    const { identifier, password } = parsed.data;
    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM farmer_profiles WHERE username = ? OR email = ?',
      [identifier, identifier.toLowerCase()]
    );

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Incorrect username/email or password.' });
      return;
    }

    const farmerId = Number(row.id);
    const session = createSession(farmerId);
    setSessionCookie(req, res, session.rawToken);

    res.json({
      farmer: mapFarmerRow(row),
      token: session.rawToken,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.sessionTokenHash) {
      revokeSession(req.sessionTokenHash);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ farmer: req.farmer });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile fields.' });
      return;
    }
    const { fullName, phone, farmName, farmAreaAcres, primaryCountry } = parsed.data;
    execute(
      `UPDATE farmer_profiles
       SET full_name = ?, phone = ?, farm_name = ?, farm_area_acres = ?, primary_country = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [fullName, phone, farmName, farmAreaAcres, primaryCountry, req.farmer!.id]
    );
    const updated = queryOne<Record<string, unknown>>(
      'SELECT * FROM farmer_profiles WHERE id = ?',
      [req.farmer!.id]
    )!;
    res.json({ farmer: mapFarmerRow(updated) });
  });

  // ---------------- SOIL DETAILS ----------------
  app.get('/api/soil', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Record<string, unknown>>(
      'SELECT * FROM soil_details WHERE farmer_id = ? ORDER BY updated_at DESC, id DESC',
      [req.farmer!.id]
    );
    res.json({ records: rows.map(mapSoilRow) });
  });

  app.post('/api/soil', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = soilSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid soil details.' });
      return;
    }
    const { soilType, ph, nitrogen, phosphorus, potassium, sampleDate, notes } = parsed.data;
    const inserted = execute(
      `INSERT INTO soil_details (farmer_id, soil_type, ph, nitrogen, phosphorus, potassium, sample_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.farmer!.id, soilType, ph, nitrogen, phosphorus, potassium, sampleDate || null, notes]
    );
    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM soil_details WHERE id = ? AND farmer_id = ?',
      [inserted.lastInsertRowId, req.farmer!.id]
    )!;
    res.status(201).json({ record: mapSoilRow(row) });
  });

  app.delete('/api/soil/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid record ID.' });
      return;
    }
    const result = execute('DELETE FROM soil_details WHERE id = ? AND farmer_id = ?', [id, req.farmer!.id]);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Soil record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------- SOIL CERTIFICATES ----------------
  app.get('/api/certificates', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Record<string, unknown>>(
      'SELECT * FROM soil_certificates WHERE farmer_id = ? ORDER BY uploaded_at DESC, id DESC',
      [req.farmer!.id]
    );
    res.json({ certificates: rows.map(mapCertRow) });
  });

  app.post(
    '/api/certificates',
    requireAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'Certificate file exceeds the 5 MB limit.' });
          return;
        }
        if (err) {
          res.status(400).json({ error: 'Unable to process uploaded file.' });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF, JPG, JPEG, or PNG soil testing certificate.' });
        return;
      }

      const detected = detectSafeFileType(req.file.buffer, req.file.originalname);
      if (!detected) {
        res.status(400).json({
          error: 'Unsupported or invalid file format. Only authentic PDF, JPG, JPEG, and PNG documents are accepted.',
        });
        return;
      }

      const labName = String(req.body?.labName || '').trim().slice(0, 120);
      const testDateRaw = String(req.body?.testDate || '').trim().slice(0, 20);
      const notes = String(req.body?.notes || '').trim().slice(0, 500);
      const cleanOriginalName = path.basename(req.file.originalname).replace(/[^\w.\- ()]/g, '_').slice(0, 140);
      const storedFilename = `${crypto.randomUUID()}${detected.ext}`;
      const destinationPath = path.resolve(UPLOADS_DIR, storedFilename);

      if (!destinationPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(destinationPath, req.file.buffer);

      const inserted = execute(
        `INSERT INTO soil_certificates
         (farmer_id, original_name, stored_filename, mime_type, size_bytes, lab_name, test_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.farmer!.id,
          cleanOriginalName,
          storedFilename,
          detected.mime,
          req.file.size,
          labName,
          testDateRaw || null,
          notes,
        ]
      );

      const row = queryOne<Record<string, unknown>>(
        'SELECT * FROM soil_certificates WHERE id = ? AND farmer_id = ?',
        [inserted.lastInsertRowId, req.farmer!.id]
      )!;
      res.status(201).json({ certificate: mapCertRow(row) });
    }
  );

  app.get('/api/certificates/:id/download', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid certificate ID.' });
      return;
    }

    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM soil_certificates WHERE id = ? AND farmer_id = ?',
      [id, req.farmer!.id]
    );
    if (!row) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }

    const storedFilename = path.basename(String(row.stored_filename));
    const filePath = path.resolve(UPLOADS_DIR, storedFilename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Certificate file is no longer available on disk.' });
      return;
    }

    const safeName = String(row.original_name).replace(/["\r\n]/g, '_');
    const inline = req.query.inline === '1';
    res.setHeader('Content-Type', String(row.mime_type));
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  });

  app.delete('/api/certificates/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid certificate ID.' });
      return;
    }

    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM soil_certificates WHERE id = ? AND farmer_id = ?',
      [id, req.farmer!.id]
    );
    if (!row) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, path.basename(String(row.stored_filename)));
    if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Proceed with DB removal
      }
    }

    execute('DELETE FROM soil_certificates WHERE id = ? AND farmer_id = ?', [id, req.farmer!.id]);
    res.json({ ok: true });
  });

  // ---------------- AGRICULTURAL LOCATIONS & GEOCODING ----------------
  app.get('/api/locations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Record<string, unknown>>(
      'SELECT * FROM agricultural_locations WHERE farmer_id = ? ORDER BY created_at DESC, id DESC',
      [req.farmer!.id]
    );
    res.json({ locations: rows.map(mapLocationRow) });
  });

  app.post('/api/locations/geocode', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      country: z.string().trim().max(100).optional().default(''),
      state: z.string().trim().max(100).optional().default(''),
      district: z.string().trim().max(100).optional().default(''),
      cityVillage: z.string().trim().min(2, 'Enter at least 2 characters for the city or village name.').max(100),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid search input.' });
      return;
    }

    try {
      const results = await searchLocations(parsed.data);
      res.json({ results });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Geocoding lookup failed.',
      });
    }
  });

  app.post('/api/locations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = locationSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid location details.' });
      return;
    }

    const d = parsed.data;
    const inserted = execute(
      `INSERT INTO agricultural_locations
       (farmer_id, country, state, district, city_village, latitude, longitude, elevation, timezone, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.farmer!.id,
        d.country,
        d.state,
        d.district,
        d.cityVillage,
        d.latitude,
        d.longitude,
        d.elevation,
        d.timezone,
        d.source,
      ]
    );

    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM agricultural_locations WHERE id = ? AND farmer_id = ?',
      [inserted.lastInsertRowId, req.farmer!.id]
    )!;
    res.status(201).json({ location: mapLocationRow(row) });
  });

  app.delete('/api/locations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid location ID.' });
      return;
    }
    const result = execute('DELETE FROM agricultural_locations WHERE id = ? AND farmer_id = ?', [
      id,
      req.farmer!.id,
    ]);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Location not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------- CULTIVATION DETAILS ----------------
  app.get('/api/cultivation', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Record<string, unknown>>(
      'SELECT * FROM cultivation_details WHERE farmer_id = ? ORDER BY created_at DESC, id DESC',
      [req.farmer!.id]
    );
    res.json({ records: rows.map(mapCultivationRow) });
  });

  app.post('/api/cultivation', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = cultivationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cultivation period.' });
      return;
    }
    const { weatherType, startMonth, endMonth } = parsed.data;
    const inserted = execute(
      `INSERT INTO cultivation_details (farmer_id, weather_type, start_month, end_month)
       VALUES (?, ?, ?, ?)`,
      [req.farmer!.id, weatherType, startMonth, endMonth]
    );
    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM cultivation_details WHERE id = ? AND farmer_id = ?',
      [inserted.lastInsertRowId, req.farmer!.id]
    )!;
    res.status(201).json({ record: mapCultivationRow(row) });
  });

  app.delete('/api/cultivation/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid cultivation window ID.' });
      return;
    }
    const result = execute('DELETE FROM cultivation_details WHERE id = ? AND farmer_id = ?', [
      id,
      req.farmer!.id,
    ]);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Cultivation window not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------- HISTORICAL RAINFALL (OPEN-METEO) ----------------
  app.post('/api/rainfall/fetch', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      locationId: z.number().int().positive(),
      startMonth: z.number().int().min(1).max(12).optional().nullable(),
      endMonth: z.number().int().min(1).max(12).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid location ID is required.' });
      return;
    }

    const locRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM agricultural_locations WHERE id = ? AND farmer_id = ?',
      [parsed.data.locationId, req.farmer!.id]
    );
    if (!locRow) {
      res.status(404).json({ error: 'Selected agricultural location was not found.' });
      return;
    }

    const location = mapLocationRow(locRow);
    try {
      await fetchAndStoreHistoricalRainfall(location);
      const analysis = getRainfallAnalysis(
        location,
        parsed.data.startMonth || null,
        parsed.data.endMonth || null
      );
      res.json({ analysis });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to retrieve historical rainfall from Open-Meteo.',
      });
    }
  });

  app.get('/api/rainfall/analysis', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const locationIdParam = req.query.locationId ? Number(req.query.locationId) : null;
    const startMonth = req.query.startMonth ? Number(req.query.startMonth) : null;
    const endMonth = req.query.endMonth ? Number(req.query.endMonth) : null;

    let locRow: Record<string, unknown> | null = null;
    if (locationIdParam && Number.isInteger(locationIdParam)) {
      locRow = queryOne<Record<string, unknown>>(
        'SELECT * FROM agricultural_locations WHERE id = ? AND farmer_id = ?',
        [locationIdParam, req.farmer!.id]
      );
    } else {
      locRow = queryOne<Record<string, unknown>>(
        'SELECT * FROM agricultural_locations WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
        [req.farmer!.id]
      );
    }

    if (!locRow) {
      res.json({ analysis: null });
      return;
    }

    const location = mapLocationRow(locRow);
    let sm = startMonth && startMonth >= 1 && startMonth <= 12 ? startMonth : null;
    let em = endMonth && endMonth >= 1 && endMonth <= 12 ? endMonth : null;

    if (!sm || !em) {
      const latestCult = queryOne<Record<string, unknown>>(
        'SELECT * FROM cultivation_details WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
        [req.farmer!.id]
      );
      if (latestCult) {
        sm = Number(latestCult.start_month);
        em = Number(latestCult.end_month);
      }
    }

    const analysis = getRainfallAnalysis(location, sm, em);
    res.json({ analysis, location });
  });

  // ---------------- RECOMMENDATIONS & HISTORY ----------------
  app.post('/api/recommendations/generate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      soilId: z.number().int().positive(),
      locationId: z.number().int().positive(),
      cultivationId: z.number().int().positive(),
      certificateId: z.number().int().positive().nullable().optional().default(null),
      refreshRainfall: z.boolean().optional().default(false),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please select soil, location, and cultivation details first.' });
      return;
    }

    const soilRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM soil_details WHERE id = ? AND farmer_id = ?',
      [parsed.data.soilId, req.farmer!.id]
    );
    const locRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM agricultural_locations WHERE id = ? AND farmer_id = ?',
      [parsed.data.locationId, req.farmer!.id]
    );
    const cultRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM cultivation_details WHERE id = ? AND farmer_id = ?',
      [parsed.data.cultivationId, req.farmer!.id]
    );

    if (!soilRow || !locRow || !cultRow) {
      res.status(404).json({
        error: 'Soil, location, or cultivation record could not be verified for your account.',
      });
      return;
    }

    let validCertId: number | null = null;
    if (parsed.data.certificateId) {
      const certRow = queryOne<{ id: number }>(
        'SELECT id FROM soil_certificates WHERE id = ? AND farmer_id = ?',
        [parsed.data.certificateId, req.farmer!.id]
      );
      if (certRow) validCertId = Number(certRow.id);
    }

    const soil = mapSoilRow(soilRow);
    const location = mapLocationRow(locRow);
    const cultivation = mapCultivationRow(cultRow);

    let rainfall = getRainfallAnalysis(location, cultivation.startMonth, cultivation.endMonth);
    if (!rainfall || parsed.data.refreshRainfall) {
      try {
        await fetchAndStoreHistoricalRainfall(location);
        rainfall = getRainfallAnalysis(location, cultivation.startMonth, cultivation.endMonth);
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `Could not collect Open-Meteo rainfall before generating recommendation: ${err.message}`
              : 'Historical rainfall collection failed.',
        });
        return;
      }
    }

    const cropRows = queryAll<Record<string, unknown>>('SELECT * FROM crops ORDER BY name ASC');
    const crops = cropRows.map(mapCropRow);

    const { recommendations, dataCompletenessNote } = runCropRecommendationEngine({
      crops,
      soil,
      cultivation,
      rainfall,
    });

    const top = recommendations[0];
    const snapshot: Omit<RecommendationHistoryRecord, 'id'> = {
      farmerId: req.farmer!.id,
      soil,
      location,
      cultivation,
      certificateId: validCertId,
      selectedPeriodRainfallMm: rainfall?.selectedPeriodTotalMm ?? null,
      dataCompletenessNote,
      createdAt: new Date().toISOString(),
      topCropName: top ? top.crop.name : 'None',
      topScore: top ? top.suitabilityScore : 0,
      recommendations,
      rainfallSnapshot: rainfall,
    };

    const histInsert = execute(
      `INSERT INTO recommendation_history (
        farmer_id, soil_id, location_id, cultivation_id, certificate_id,
        selected_period_rainfall_mm, data_completeness_note, top_crop_name, top_score, snapshot_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.farmer!.id,
        soil.id,
        location.id,
        cultivation.id,
        validCertId,
        rainfall?.selectedPeriodTotalMm ?? null,
        dataCompletenessNote,
        snapshot.topCropName,
        snapshot.topScore,
        JSON.stringify(snapshot),
      ]
    );

    const historyId = histInsert.lastInsertRowId;

    for (const item of recommendations) {
      execute(
        `INSERT INTO crop_recommendations (
          history_id, crop_id, suitability_score, soil_compatibility, rainfall_compatibility,
          season_compatibility, reasons_json, limitations_json, breakdown_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          historyId,
          item.crop.id,
          item.suitabilityScore,
          item.soilCompatibility,
          item.rainfallCompatibility,
          item.seasonCompatibility,
          JSON.stringify(item.reasons),
          JSON.stringify(item.limitations),
          JSON.stringify(item.breakdown),
        ]
      );
    }

    res.status(201).json({
      history: {
        id: historyId,
        ...snapshot,
      },
    });
  });

  app.get('/api/recommendations/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Record<string, unknown>>(
      `SELECT id, farmer_id, selected_period_rainfall_mm, data_completeness_note,
              top_crop_name, top_score, snapshot_json, created_at
       FROM recommendation_history
       WHERE farmer_id = ?
       ORDER BY id DESC`,
      [req.farmer!.id]
    );

    const items = rows.map((r) => {
      let snap: Partial<RecommendationHistoryRecord> = {};
      try {
        snap = JSON.parse(String(r.snapshot_json || '{}')) as Partial<RecommendationHistoryRecord>;
      } catch {
        snap = {};
      }
      return {
        id: Number(r.id),
        farmerId: Number(r.farmer_id),
        topCropName: String(r.top_crop_name),
        topScore: Number(r.top_score),
        selectedPeriodRainfallMm:
          r.selected_period_rainfall_mm === null ? null : Number(r.selected_period_rainfall_mm),
        dataCompletenessNote: String(r.data_completeness_note || ''),
        createdAt: String(r.created_at),
        soil: snap.soil || null,
        location: snap.location || null,
        cultivation: snap.cultivation || null,
      };
    });

    res.json({ history: items });
  });

  app.get('/api/recommendations/history/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid recommendation ID.' });
      return;
    }

    const row = queryOne<Record<string, unknown>>(
      'SELECT * FROM recommendation_history WHERE id = ? AND farmer_id = ?',
      [id, req.farmer!.id]
    );
    if (!row) {
      res.status(404).json({ error: 'Recommendation record not found.' });
      return;
    }

    const snapshot = JSON.parse(String(row.snapshot_json)) as Omit<RecommendationHistoryRecord, 'id'>;
    res.json({
      history: {
        id: Number(row.id),
        ...snapshot,
        createdAt: String(row.created_at),
      },
    });
  });

  app.delete('/api/recommendations/history/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid recommendation ID.' });
      return;
    }
    const result = execute(
      'DELETE FROM recommendation_history WHERE id = ? AND farmer_id = ?',
      [id, req.farmer!.id]
    );
    if (result.changes === 0) {
      res.status(404).json({ error: 'Recommendation record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------- DASHBOARD SUMMARY ----------------
  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const farmerId = req.farmer!.id;
    const totalRecommendations = Number(
      queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM recommendation_history WHERE farmer_id = ?', [farmerId])?.c || 0
    );
    const totalSoilRecords = Number(
      queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM soil_details WHERE farmer_id = ?', [farmerId])?.c || 0
    );
    const totalCertificates = Number(
      queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM soil_certificates WHERE farmer_id = ?', [farmerId])?.c || 0
    );
    const totalLocations = Number(
      queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM agricultural_locations WHERE farmer_id = ?', [farmerId])?.c || 0
    );

    const latestSoilRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM soil_details WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
      [farmerId]
    );
    const latestLocRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM agricultural_locations WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
      [farmerId]
    );
    const latestCultRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM cultivation_details WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
      [farmerId]
    );
    const latestHistoryRow = queryOne<Record<string, unknown>>(
      'SELECT * FROM recommendation_history WHERE farmer_id = ? ORDER BY id DESC LIMIT 1',
      [farmerId]
    );

    const recentHistoryRows = queryAll<Record<string, unknown>>(
      `SELECT id, top_crop_name, top_score, selected_period_rainfall_mm, created_at, snapshot_json
       FROM recommendation_history WHERE farmer_id = ? ORDER BY id DESC LIMIT 5`,
      [farmerId]
    );

    const latestSoil = latestSoilRow ? mapSoilRow(latestSoilRow) : null;
    const latestLocation = latestLocRow ? mapLocationRow(latestLocRow) : null;
    const latestCultivation = latestCultRow ? mapCultivationRow(latestCultRow) : null;
    const latestRainfall = latestLocation
      ? getRainfallAnalysis(
          latestLocation,
          latestCultivation?.startMonth || null,
          latestCultivation?.endMonth || null
        )
      : null;

    let latestRecommendation: RecommendationHistoryRecord | null = null;
    if (latestHistoryRow) {
      const snap = JSON.parse(String(latestHistoryRow.snapshot_json)) as Omit<RecommendationHistoryRecord, 'id'>;
      latestRecommendation = {
        id: Number(latestHistoryRow.id),
        ...snap,
        createdAt: String(latestHistoryRow.created_at),
      };
    }

    res.json({
      counts: {
        totalRecommendations,
        totalSoilRecords,
        totalCertificates,
        totalLocations,
      },
      latestSoil,
      latestLocation,
      latestCultivation,
      latestRainfall,
      latestRecommendation,
      recentHistory: recentHistoryRows.map((r) => {
        let snap: Partial<RecommendationHistoryRecord> = {};
        try {
          snap = JSON.parse(String(r.snapshot_json || '{}')) as Partial<RecommendationHistoryRecord>;
        } catch {
          snap = {};
        }
        return {
          id: Number(r.id),
          topCropName: String(r.top_crop_name),
          topScore: Number(r.top_score),
          selectedPeriodRainfallMm:
            r.selected_period_rainfall_mm === null ? null : Number(r.selected_period_rainfall_mm),
          createdAt: String(r.created_at),
          locationLabel: snap.location
            ? [snap.location.cityVillage, snap.location.country].filter(Boolean).join(', ')
            : 'Location removed',
          soilType: snap.soil?.soilType || 'Not recorded',
        };
      }),
    });
  });

  // Catch-all for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // ---------------- VITE / STATIC SERVING ----------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgroSense Smart Crop Recommendation server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
