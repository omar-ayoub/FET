import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { adminApi, setAdminToken, clearAdminToken, getAdminToken } from '../services/adminApiClient';

interface AdminEmployee {
  id: number;
  name: string;
}

interface AdminAuthState {
  employee: AdminEmployee | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithToken: (data: { access_token: string; employee_id: number; employee_name: string; expires_in: number }) => void;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthState | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [employee, setEmployee] = useState<AdminEmployee | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Verify existing token on mount
  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    adminApi<{ valid: boolean; employee_id: number | null; employee_name: string | null }>(
      '/admin/auth/verify'
    )
      .then((res) => {
        if (res.valid && res.employee_id) {
          setEmployee({ id: res.employee_id, name: res.employee_name || '' });
        } else {
          clearAdminToken();
        }
      })
      .catch(() => {
        clearAdminToken();
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch('/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Login failed' }));
        return { success: false, error: err.detail || 'Invalid credentials' };
      }

      const data = await res.json();
      setAdminToken(data.access_token);
      localStorage.setItem('pillars-admin-employee', JSON.stringify({
        id: data.employee_id,
        name: data.employee_name,
      }));
      localStorage.setItem('pillars-admin-expiry', String(Date.now() + data.expires_in * 1000));

      setEmployee({ id: data.employee_id, name: data.employee_name });
      return { success: true };
    } catch {
      return { success: false, error: 'Network error' };
    }
  }, []);

  const loginWithToken = useCallback((data: { access_token: string; employee_id: number; employee_name: string; expires_in: number }) => {
    setAdminToken(data.access_token);
    localStorage.setItem('pillars-admin-employee', JSON.stringify({ id: data.employee_id, name: data.employee_name }));
    localStorage.setItem('pillars-admin-expiry', String(Date.now() + data.expires_in * 1000));
    setEmployee({ id: data.employee_id, name: data.employee_name });
  }, []);

  const logout = useCallback(() => {
    clearAdminToken();
    setEmployee(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        employee,
        isAuthenticated: !!employee,
        isLoading,
        login,
        loginWithToken,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
