import { useAuth } from '../contexts/AuthContext';

let logoutCallback: (() => void) | null = null;

export function setLogoutCallback(callback: () => void) {
  logoutCallback = callback;
}

export async function apiClient<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const token = localStorage.getItem('pillars-auth-token');
  if (token) {
    (headers as any)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && logoutCallback) {
    const currentPath = window.location.pathname + window.location.search;
    localStorage.setItem('pillars-auth-return-path', currentPath);
    logoutCallback();
  }

  if (!response.ok) {
    const error = await response.json();
    throw error;
  }

  return response.json();
}

export function useApiLogout() {
  const { logout } = useAuth();
  setLogoutCallback(logout);
}
