/**
 * Admin API client — reads admin token from localStorage.
 * Separate from the main app apiClient to avoid cross-contamination.
 */

const ADMIN_TOKEN_KEY = 'pillars-admin-token';

export function getAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem('pillars-admin-employee');
  localStorage.removeItem('pillars-admin-expiry');
}

export async function adminApi<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  const token = getAdminToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearAdminToken();
    window.location.href = '/admin/login';
    throw new Error('Admin session expired');
  }

  if (response.status === 403) {
    throw new Error('Admin access required');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw error;
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export async function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };
  const token = getAdminToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    clearAdminToken();
    window.location.href = '/admin/login';
    throw new Error('Admin session expired');
  }

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export interface IntegrationKeyCreated {
  id: string;
  label: string;
  raw_key: string;
  key_prefix: string;
  created_at: string;
  expires_at: string | null;
}

export interface IntegrationKeyPublic {
  id: string;
  label: string;
  key_prefix: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  request_count: number;
  is_active: boolean;
}

export async function listIntegrationKeys(): Promise<IntegrationKeyPublic[]> {
  return adminApi<IntegrationKeyPublic[]>('/admin/integration/keys');
}

export async function createIntegrationKey(
  label: string,
  expiresAt?: string
): Promise<IntegrationKeyCreated> {
  return adminApi<IntegrationKeyCreated>('/admin/integration/keys', {
    method: 'POST',
    body: JSON.stringify({ label, expires_at: expiresAt || null }),
  });
}

export async function revokeIntegrationKey(id: string): Promise<void> {
  await adminApi(`/admin/integration/keys/${id}`, { method: 'DELETE' });
}
