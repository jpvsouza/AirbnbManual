const API_BASE = import.meta.env.VITE_API_URL || '/api';

const ACCESS_TOKEN_KEY = 'stayguide_access_token';
const REFRESH_TOKEN_KEY = 'stayguide_refresh_token';

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function saveTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const json = await res.json();
        const nextAccess = json?.data?.tokens?.accessToken;
        const nextRefresh = json?.data?.tokens?.refreshToken;
        if (nextAccess && nextRefresh) {
          saveTokens(nextAccess, nextRefresh);
          return nextAccess as string;
        }
        clearTokens();
        return null;
      } catch {
        clearTokens();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const { accessToken } = getStoredTokens();

  const buildHeaders = (token: string | null): HeadersInit => ({
    'Content-Type': 'application/json',
    ...(!skipAuth && token ? { Authorization: `Bearer ${token}` } : {}),
    ...(headers ?? {}),
  });

  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: buildHeaders(accessToken),
  });

  if (response.status === 401 && !skipAuth && path !== '/auth/login' && path !== '/auth/refresh') {
    const refreshedAccess = await attemptTokenRefresh();
    if (refreshedAccess) {
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: buildHeaders(refreshedAccess),
      });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || `Erro na requisição (${response.status})`,
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.details
    );
  }

  return (payload?.data ?? payload) as T;
}

export async function uploadImageToR2(
  file: File,
  purpose: 'cover' | 'gallery' | 'logo' | 'recommendation',
  propertyId?: string
): Promise<{ publicUrl: string; assetId: string }> {
  const presigned = await apiRequest<{
    assetId: string;
    uploadUrl: string;
    publicUrl: string;
  }>('/media/presign', {
    method: 'POST',
    body: JSON.stringify({
      contentType: file.type,
      sizeBytes: file.size,
      purpose,
      ...(propertyId ? { propertyId } : {}),
    }),
  });

  const putRes = await fetch(presigned.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error('Falha ao enviar imagem para o Cloudflare R2.');
  }

  await apiRequest(`/media/${presigned.assetId}/confirm`, { method: 'POST' });
  return { publicUrl: presigned.publicUrl, assetId: presigned.assetId };
}
