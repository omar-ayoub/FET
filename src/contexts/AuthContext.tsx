import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { loginWithEmail, verifyToken, type LoginResponse } from '../services/authService';
import { setLastBiometricEmail } from '../services/webauthnService';

export interface Employee {
  id: number;
  name: string;
}

export type LoginResult =
  | { success: true }
  | { success: false; error: 'invalid_credentials' }
  | { success: false; error: 'account_locked' }
  | { success: false; error: 'account_pending' }
  | { success: false; error: 'account_deactivated' }
  | { success: false; error: 'rate_limited'; retryAfter: number }
  | { success: false; error: 'network_error' };

export interface AuthContextValue {
  employee: Employee | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  loginWithToken: (response: LoginResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEYS = {
  TOKEN: 'pillars-auth-token',
  EMPLOYEE: 'pillars-auth-employee',
  EXPIRY: 'pillars-auth-expiry',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthenticated = !!employee && !!token;

  const loadAuthFromStorage = useCallback((): { token: string; employee: Employee } | null => {
    try {
      const storedToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
      const storedEmployee = localStorage.getItem(STORAGE_KEYS.EMPLOYEE);
      const storedExpiry = localStorage.getItem(STORAGE_KEYS.EXPIRY);

      if (storedToken && storedEmployee) {
        if (storedExpiry) {
          const expiryDate = new Date(storedExpiry);
          if (new Date() >= expiryDate) {
            clearStorage();
            return null;
          }
        }
        const employeeData = JSON.parse(storedEmployee);
        setToken(storedToken);
        setEmployee(employeeData);
        return { token: storedToken, employee: employeeData };
      }
    } catch (error) {
      console.error('Error loading auth from storage:', error);
      clearStorage();
    }
    return null;
  }, []);

  const clearStorage = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.EMPLOYEE);
    localStorage.removeItem(STORAGE_KEYS.EXPIRY);
    localStorage.removeItem('pillars-auth-return-path');
    // Reset the enrollment prompt so it re-appears on next login
    // if the user never actually completed biometric enrollment.
    if (localStorage.getItem('pillars-webauthn-enrolled') !== 'true') {
      localStorage.removeItem('pillars-webauthn-prompt-dismissed');
    }
    setToken(null);
    setEmployee(null);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    try {
      const response: LoginResponse = await loginWithEmail(email, password);

      const employeeData = {
        id: response.employee_id,
        name: response.employee_name,
      };

      const expiryDate = new Date(Date.now() + response.expires_in * 1000);

      localStorage.setItem(STORAGE_KEYS.TOKEN, response.access_token);
      localStorage.setItem(STORAGE_KEYS.EMPLOYEE, JSON.stringify(employeeData));
      localStorage.setItem(STORAGE_KEYS.EXPIRY, expiryDate.toISOString());
      setLastBiometricEmail(email);

      setToken(response.access_token);
      setEmployee(employeeData);

      const from = (location.state as any)?.from || localStorage.getItem('pillars-auth-return-path') || '/';
      navigate(from, { replace: true });

      return { success: true };
    } catch (error: any) {
      if (error.detail?.includes('Invalid email or password')) {
        return { success: false, error: 'invalid_credentials' };
      } else if (error.detail?.includes('locked')) {
        return { success: false, error: 'account_locked' };
      } else if (error.detail?.includes('pending')) {
        return { success: false, error: 'account_pending' };
      } else if (error.detail?.includes('deactivated')) {
        return { success: false, error: 'account_deactivated' };
      } else if (error.detail === 'Too many login attempts' || error.retry_after) {
        return { success: false, error: 'rate_limited', retryAfter: error.retry_after || 0 };
      } else {
        return { success: false, error: 'network_error' };
      }
    }
  }, [navigate, location.state]);

  const loginWithToken = useCallback((response: LoginResponse) => {
    const employeeData = { id: response.employee_id, name: response.employee_name };
    const expiryDate = new Date(Date.now() + response.expires_in * 1000);
    localStorage.setItem(STORAGE_KEYS.TOKEN, response.access_token);
    localStorage.setItem(STORAGE_KEYS.EMPLOYEE, JSON.stringify(employeeData));
    localStorage.setItem(STORAGE_KEYS.EXPIRY, expiryDate.toISOString());
    setToken(response.access_token);
    setEmployee(employeeData);
    const from = localStorage.getItem('pillars-auth-return-path') || '/';
    navigate(from, { replace: true });
  }, [navigate]);

  const logout = useCallback(() => {
    clearStorage();
    navigate('/login', { replace: true });
  }, [clearStorage, navigate]);

  useEffect(() => {
    const verifyTokenOnMount = async () => {
      const stored = loadAuthFromStorage();

      if (stored) {
        try {
          const result = await verifyToken(stored.token);
          if (!result.valid) {
            clearStorage();
          }
        } catch (error) {
          const storedExpiry = localStorage.getItem(STORAGE_KEYS.EXPIRY);
          if (storedExpiry && new Date() >= new Date(storedExpiry)) {
            clearStorage();
          }
        }
      }

      setIsLoading(false);
    };

    verifyTokenOnMount();
  }, [loadAuthFromStorage, clearStorage]);

  const value: AuthContextValue = {
    employee,
    token,
    isAuthenticated,
    isLoading,
    login,
    loginWithToken,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
