const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
}

export function getToken(): string | null {
  return localStorage.getItem('accessToken');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('accessToken', token);
  else localStorage.removeItem('accessToken');
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers ?? {}),
  };
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const err = payload ?? { message: res.statusText };
    throw new Error(err.message ?? err.title ?? 'Request failed');
  }

  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}
