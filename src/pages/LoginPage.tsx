import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import type { LoginResult } from '../contexts/AuthContext';
import type { LoginResponse } from '../services/authService';
import {
  isBiometricAvailable,
  isBiometricEnrolled,
  getLastBiometricEmail,
  authenticateWithBiometric,
} from '../services/webauthnService';

export function LoginPage() {
  const { t } = useTranslation();
  const { login, loginWithToken } = useAuth();
  const location = useLocation();
  const successMessage = (location.state as any)?.message ?? null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);

  const isOffline = !navigator.onLine;

  useEffect(() => {
    isBiometricAvailable().then((available) => {
      setBiometricAvailable(available && isBiometricEnrolled());
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t('login.error_empty_fields'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result: LoginResult = await login(email, password);

      if (!result.success) {
        switch (result.error) {
          case 'invalid_credentials':
            setError(t('login.error_invalid_credentials'));
            break;
          case 'account_locked':
            setError(t('login.error_account_locked'));
            break;
          case 'account_pending':
            setError(t('login.error_account_pending'));
            break;
          case 'account_deactivated':
            setError(t('login.error_account_deactivated'));
            break;
          case 'rate_limited':
            const minutes = Math.ceil(result.retryAfter / 60);
            setError(t('login.error_rate_limited', { minutes }));
            break;
          case 'network_error':
            setError(t('login.error_network'));
            break;
        }
      }
    } catch {
      setError(t('login.error_network'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBiometricLogin = async () => {
    setError(null);
    setBiometricLoading(true);

    const storedEmail = getLastBiometricEmail();
    const loginEmail = storedEmail || email;

    if (!loginEmail) {
      setError(t('login.biometric_email_required'));
      setBiometricLoading(false);
      return;
    }

    try {
      const response: LoginResponse = await authenticateWithBiometric(loginEmail);
      loginWithToken(response);
    } catch (err: any) {
      const msg = err?.message ?? '';
      if (msg === 'no_credentials') {
        setError(t('login.biometric_not_enrolled'));
      } else if (msg.includes('cancel') || msg.includes('abort') || msg.includes('NotAllowedError')) {
        // user cancelled — no error message needed
      } else {
        setError(t('login.biometric_failed'));
      }
    } finally {
      setBiometricLoading(false);
    }
  };

  if (isOffline) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen ps-4 pe-4">
        <h1 className="text-2xl font-bold text-content-primary mb-4">{t('login.title')}</h1>
        <div className="text-content-error text-center mb-4">
          {t('login.error_offline')}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen ps-4 pe-4">
      <h1 className="text-2xl font-bold text-content-primary mb-2">{t('login.title')}</h1>
      <p className="text-content-secondary mb-8 text-center">{t('login.subtitle')}</p>

      {successMessage && (
        <div className="w-full max-w-sm mb-4 p-3 bg-success-bg text-success-default rounded text-sm text-center">
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        {/* Email Field */}
        <div className="mb-4">
          <label htmlFor="email" className="block text-sm font-medium text-content-primary mb-2">
            {t('login.email_placeholder')}
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('login.email_placeholder')}
            disabled={isLoading || biometricLoading}
            className="w-full h-12 px-3 rounded border border-border-default bg-bg-secondary text-content-primary placeholder-content-tertiary focus:outline-none focus:ring-2 focus:ring-accent-default disabled:opacity-50"
            autoComplete="email"
            required
          />
        </div>

        {/* Password Field */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="password" className="block text-sm font-medium text-content-primary">
              {t('login.password_placeholder')}
            </label>
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-xs text-accent-default hover:text-accent-hover disabled:opacity-50"
              disabled={isLoading || biometricLoading}
            >
              {showPassword ? t('login.hide_password') : t('login.show_password')}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('login.password_placeholder')}
            disabled={isLoading || biometricLoading}
            className="w-full h-12 px-3 rounded border border-border-default bg-bg-secondary text-content-primary placeholder-content-tertiary focus:outline-none focus:ring-2 focus:ring-accent-default disabled:opacity-50"
            autoComplete="current-password"
            required
          />
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-error-bg text-error-default rounded text-sm">
            {error}
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || biometricLoading || !email || !password}
          className="w-full h-12 bg-accent-default text-white font-medium rounded hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors mb-4"
        >
          {isLoading ? t('login.logging_in') : t('login.submit')}
        </button>

        {/* Forgot Password Link */}
        <div className="text-center">
          <a
            href="/forgot-password"
            className="text-sm text-accent-default hover:text-accent-hover"
          >
            {t('login.forgot_password')}
          </a>
        </div>
      </form>

      {/* Biometric Login */}
      {biometricAvailable && (
        <div className="mt-6 w-full max-w-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-border-default" />
            <span className="text-xs text-content-tertiary">{t('login.or')}</span>
            <div className="flex-1 h-px bg-border-default" />
          </div>
          <button
            type="button"
            onClick={handleBiometricLogin}
            disabled={isLoading || biometricLoading}
            className="w-full h-12 flex items-center justify-center gap-3 rounded border-2 border-accent-default text-accent-default font-medium hover:bg-accent-default hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {biometricLoading ? (
              <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <BiometricIcon />
            )}
            {biometricLoading ? t('login.biometric_verifying') : t('login.biometric_login')}
          </button>
        </div>
      )}
    </div>
  );
}

function BiometricIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a4 4 0 0 0-4 4" />
      <path d="M20 12c0 4.418-3.582 8-8 8S4 16.418 4 12" />
      <path d="M12 12c0-1.105.895-2 2-2" />
      <path d="M8 12a4 4 0 0 1 8 0" />
      <path d="M12 6v2" />
      <path d="M12 16v2" />
    </svg>
  );
}
