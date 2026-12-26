// Session token is held strictly in JS memory (never written to localStorage/sessionStorage).
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

interface RequestOptions extends RequestInit {
  isFormData?: boolean;
}

export async function apiRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'AgroSense');

  if (!options.isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 204) {
    return {} as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${response.status}.`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function downloadCertificateFile(
  certId: number,
  filename: string,
  inline = false
): Promise<void> {
  const headers = new Headers({ 'X-Requested-With': 'AgroSense' });
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const url = `/api/certificates/${certId}/download${inline ? '?inline=1' : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new Error('Unable to access this soil certificate.');
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  if (inline) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  } else {
    link.download = filename;
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
