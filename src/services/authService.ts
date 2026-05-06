export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  employee_id: number;
  employee_name: string;
  is_admin: boolean;
  expires_in: number;
}

export interface TokenVerifyResponse {
  valid: boolean;
  employee_id: number | null;
  employee_name: string | null;
}

export interface AuthErrorResponse {
  detail: string;
  retry_after?: number;
}

const API_BASE_URL = '';

export async function loginWithEmail(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const error: AuthErrorResponse = await response.json();
    throw error;
  }

  return response.json();
}

export async function verifyToken(token: string): Promise<TokenVerifyResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/verify`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  return response.json();
}

export async function forgotPassword(email: string): Promise<void> {
  await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  // Always resolve — anti-enumeration (spec FR-004)
}

export async function setupPassword(token: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/setup-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  if (!response.ok) {
    const error: AuthErrorResponse = await response.json();
    throw error;
  }
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  if (!response.ok) {
    const error: AuthErrorResponse = await response.json();
    throw error;
  }
}
