const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim();
export const API_BASE = rawApiUrl ? rawApiUrl.replace(/\/+$/, '') : '';
export const APP_ENV = import.meta.env.VITE_APP_ENV || 'dev';

export const TOKEN_KEY = 'mimandado_token';
export const USER_KEY = 'mimandado_user';

export class ApiError extends Error {
  constructor(message, { status = 0, isNetworkError = false, errors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.errors = errors;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE}${cleanPath}`;
  const authToken = token !== undefined ? token : getStoredToken();

  const headers = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Sin conexión con el servidor.', {
      status: 0,
      isNetworkError: true,
    });
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    // 502/503/504 desde proxy o SW suelen indicar servidor inalcanzable/offline
    const isOfflineGateway = response.status === 502 || response.status === 503 || response.status === 504;
    throw new ApiError(
      payload?.message ||
        (isOfflineGateway
          ? 'Servidor temporalmente fuera de línea.'
          : `Error del servidor (${response.status})`),
      {
        status: response.status,
        isNetworkError: isOfflineGateway,
        errors: payload?.errors || null,
      }
    );
  }

  return payload;
}
