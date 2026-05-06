import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resetPassword } from '../services/authService';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(t('auth.password_too_short'));
      return;
    }
    if (password !== confirm) {
      setError(t('auth.passwords_mismatch'));
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword(token, password);
      navigate('/login', { state: { message: t('auth.reset_success') } });
    } catch (err: any) {
      const detail = err?.detail ?? '';
      if (detail.toLowerCase().includes('expir')) {
        setError(t('auth.token_expired'));
      } else {
        setError(t('auth.token_invalid'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen ps-4 pe-4">
        <p className="text-content-error mb-4">{t('auth.token_invalid')}</p>
        <Link to="/login" className="text-sm text-accent-default hover:text-accent-hover">
          {t('auth.back_to_login')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen ps-4 pe-4">
      <h1 className="text-2xl font-bold text-content-primary mb-8">
        {t('auth.reset_password_title')}
      </h1>

      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="password" className="block text-sm font-medium text-content-primary">
              {t('auth.new_password_placeholder')}
            </label>
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-xs text-accent-default hover:text-accent-hover"
              disabled={isLoading}
            >
              {showPassword ? t('login.hide_password') : t('login.show_password')}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('auth.new_password_placeholder')}
            disabled={isLoading}
            className="w-full h-12 px-3 rounded border border-border-default bg-bg-secondary text-content-primary placeholder-content-tertiary focus:outline-none focus:ring-2 focus:ring-accent-default disabled:opacity-50"
            autoComplete="new-password"
            required
          />
        </div>

        <div className="mb-6">
          <label htmlFor="confirm" className="block text-sm font-medium text-content-primary mb-2">
            {t('auth.confirm_password_placeholder')}
          </label>
          <input
            id="confirm"
            type={showPassword ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={t('auth.confirm_password_placeholder')}
            disabled={isLoading}
            className="w-full h-12 px-3 rounded border border-border-default bg-bg-secondary text-content-primary placeholder-content-tertiary focus:outline-none focus:ring-2 focus:ring-accent-default disabled:opacity-50"
            autoComplete="new-password"
            required
          />
        </div>

        {error && (
          <div className="mb-4 p-3 bg-error-bg text-error-default rounded text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !password || !confirm}
          className="w-full h-12 bg-accent-default text-white font-medium rounded hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors mb-4"
        >
          {isLoading ? t('auth.submitting') : t('auth.reset_password_title')}
        </button>

        <div className="text-center">
          <Link to="/login" className="text-sm text-accent-default hover:text-accent-hover">
            {t('auth.back_to_login')}
          </Link>
        </div>
      </form>
    </div>
  );
}
