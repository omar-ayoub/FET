export interface LoginRequest {
  pin: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  employee_id: number;
  employee_name: string;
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

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function loginWithPin(pin: string): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pin }),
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
