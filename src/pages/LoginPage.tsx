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
import { Button } from '../components/ui';
import { AuthShell } from '../components/auth/AuthShell';
import {
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowForwardIcon,
  FingerprintIcon,
} from '../components/auth/icons';

export function LoginPage() {
  const { t } = useTranslation();
  const { login, loginWithToken } = useAuth();
  const location = useLocation();
  const successMessage = (location.state as { message?: string } | null)?.message ?? null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);

  const isOffline = !navigator.onLine;
  const isBusy = isLoading || biometricLoading;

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
          case 'rate_limited': {
            const minutes = Math.ceil(result.retryAfter / 60);
            setError(t('login.error_rate_limited', { minutes }));
            break;
          }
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
    } catch (err) {
      const msg = (err as Error)?.message ?? '';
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
      <AuthShell title={t('login.title')} showBrand subtitle={t('login.subtitle')}>
        <div
          role="alert"
          className="rounded border border-error bg-error-container/40 text-on-error-container px-md py-sm text-body-md"
        >
          {t('login.error_offline')}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('login.title')} showBrand subtitle={t('login.subtitle')}>
      {successMessage && (
        <div
          role="status"
          className="rounded border border-tertiary bg-tertiary-container/30 text-tertiary px-md py-sm text-body-md"
        >
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-lg" noValidate>
        {/* Email */}
        <div className="flex flex-col gap-sm">
          <label htmlFor="email" className="text-label-lg text-on-surface-variant">
            {t('login.email_placeholder')}
          </label>
          <div className="relative flex items-center">
            <span className="absolute start-3 inset-y-0 flex items-center text-on-surface-variant pointer-events-none">
              <MailIcon />
            </span>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@pillars.ops"
              disabled={isBusy}
              autoComplete="email"
              required
              className="w-full h-14 ps-11 pe-md bg-surface-container-highest border border-outline-variant rounded text-on-surface text-body-md placeholder:text-on-surface-variant/60 focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 disabled:opacity-50 transition-colors"
            />
          </div>
        </div>

        {/* Password */}
        <div className="flex flex-col gap-sm">
          <label htmlFor="password" className="text-label-lg text-on-surface-variant">
            {t('login.password_placeholder')}
          </label>
          <div className="relative flex items-center">
            <span className="absolute start-3 inset-y-0 flex items-center text-on-surface-variant pointer-events-none">
              <LockIcon />
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={isBusy}
              autoComplete="current-password"
              required
              className="w-full h-14 ps-11 pe-11 bg-surface-container-highest border border-outline-variant rounded text-on-surface text-body-md placeholder:text-on-surface-variant/60 focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 disabled:opacity-50 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              disabled={isBusy}
              aria-label={showPassword ? t('login.hide_password') : t('login.show_password')}
              className="absolute end-3 inset-y-0 flex items-center text-on-surface-variant hover:text-on-surface transition-colors disabled:opacity-50"
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded border border-error bg-error-container/40 text-on-error-container px-md py-sm text-body-md"
          >
            {error}
          </div>
        )}

        {/* Submit */}
        <Button
          type="submit"
          variant="primary"
          fullWidth
          loading={isLoading}
          disabled={isBusy || !email || !password}
          iconEnd={<ArrowForwardIcon />}
          className="mt-1"
        >
          {isLoading ? t('login.logging_in') : t('login.submit')}
        </Button>

        {/* Biometric */}
        {biometricAvailable && (
          <>
            <div className="flex items-center gap-md mt-1">
              <div className="h-px flex-1 bg-outline-variant" />
              <span className="text-label-md uppercase tracking-widest text-on-surface-variant">
                {t('login.or')}
              </span>
              <div className="h-px flex-1 bg-outline-variant" />
            </div>

            <Button
              type="button"
              variant="secondary"
              fullWidth
              loading={biometricLoading}
              disabled={isBusy}
              onClick={handleBiometricLogin}
              iconStart={<FingerprintIcon className="text-ember" />}
              className="!border-ember"
            >
              {biometricLoading ? t('login.biometric_verifying') : t('login.biometric_login')}
            </Button>
          </>
        )}
      </form>

      <div className="flex justify-between items-center mt-sm">
        <a
          href="/forgot-password"
          className="text-label-md text-on-surface-variant hover:text-ember underline decoration-outline-variant hover:decoration-ember transition-colors"
        >
          {t('login.forgot_password')}
        </a>
      </div>
    </AuthShell>
  );
}
