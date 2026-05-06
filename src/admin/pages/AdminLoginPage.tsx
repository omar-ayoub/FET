import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import {
  isBiometricAvailable,
  isBiometricEnrolled,
  getLastBiometricEmail,
  authenticateWithBiometric,
  setLastBiometricEmail,
} from '../../services/webauthnService';

const ADMIN_BIOMETRIC_EMAIL_KEY = 'pillars-admin-webauthn-last-email';

function getAdminBiometricEmail(): string {
  return localStorage.getItem(ADMIN_BIOMETRIC_EMAIL_KEY) ?? '';
}

function setAdminBiometricEmail(email: string): void {
  localStorage.setItem(ADMIN_BIOMETRIC_EMAIL_KEY, email);
}

export function AdminLoginPage() {
  const { t } = useTranslation();
  const { login, loginWithToken, isAuthenticated } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/admin', { replace: true });
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    isBiometricAvailable().then((available) => {
      setBiometricAvailable(available && isBiometricEnrolled());
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, password);
    if (result.success) {
      setAdminBiometricEmail(email);
      setLastBiometricEmail(email);
      navigate('/admin', { replace: true });
    } else {
      setError(result.error || t('admin.login.error'));
    }
    setLoading(false);
  };

  const handleBiometricLogin = async () => {
    setError('');
    setBiometricLoading(true);

    const loginEmail = getAdminBiometricEmail() || getLastBiometricEmail() || email;
    if (!loginEmail) {
      setError('Enter your email first, then tap biometric sign-in.');
      setBiometricLoading(false);
      return;
    }

    try {
      const response = await authenticateWithBiometric(loginEmail);
      if (!response.is_admin) {
        setError('This account does not have admin access.');
        setBiometricLoading(false);
        return;
      }
      loginWithToken(response);
      navigate('/admin', { replace: true });
    } catch (err: any) {
      const msg = err?.message ?? '';
      if (msg === 'no_credentials') {
        setError('No biometric credential found. Please sign in with your password.');
      } else if (msg.includes('cancel') || msg.includes('abort') || msg.includes('NotAllowed')) {
        // user cancelled
      } else {
        setError('Biometric authentication failed. Please use your password.');
      }
    } finally {
      setBiometricLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-secondary p-4">
      <div className="w-full max-w-sm">
        <div className="rounded-xl bg-surface-elevated border border-border-default shadow-sm p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 rounded-full bg-primary-600 mx-auto mb-4 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-content-primary">{t('admin.login.title')}</h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-content-secondary mb-1">
                {t('auth.email_label', 'Email')}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full px-4 py-3 rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
                required
                autoComplete="email"
                disabled={loading || biometricLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-content-secondary mb-1">
                {t('admin.login.password_label')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('admin.login.password_placeholder')}
                className="w-full px-4 py-3 rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
                required
                minLength={6}
                autoComplete="current-password"
                disabled={loading || biometricLoading}
              />
            </div>

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400 text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || biometricLoading || !email || password.length < 6}
              className="w-full py-3 rounded-lg bg-primary-600 text-white font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-ui"
            >
              {loading ? '...' : t('admin.login.submit')}
            </button>
          </form>

          {biometricAvailable && (
            <>
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-border-default" />
                <span className="text-xs text-content-tertiary">or</span>
                <div className="flex-1 h-px bg-border-default" />
              </div>
              <button
                type="button"
                onClick={handleBiometricLogin}
                disabled={loading || biometricLoading}
                className="w-full py-3 flex items-center justify-center gap-2 rounded-lg border-2 border-primary-600 text-primary-600 font-medium hover:bg-primary-50 dark:hover:bg-primary-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-ui"
              >
                {biometricLoading ? (
                  <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <FingerprintIcon />
                )}
                {biometricLoading ? 'Verifying...' : 'Sign in with Biometrics'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FingerprintIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 0 1 8 4" />
      <path d="M5 19.5C5.5 18 6 15 6 12c0-1.7.7-3.3 2-4.5" />
      <path d="M17.8 21.5c.5-1.7.7-3.5.2-5.5" />
      <path d="M22 12c0 1-.1 2-.3 3" />
      <path d="M12 22c-.7-2.5-1-5-1-7 0-2.8 2.2-5 5-5 .8 0 1.5.1 2.1.4" />
      <path d="M12 7c-2.2 0-4 1.8-4 4 0 2.2.5 4.3 1.5 6.2" />
    </svg>
  );
}
