import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { forgotPassword } from '../services/authService';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await forgotPassword(email);
    } catch {
      // Intentionally swallowed — anti-enumeration
    } finally {
      setIsLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen ps-4 pe-4">
      <h1 className="text-2xl font-bold text-content-primary mb-2">
        {t('auth.forgot_password_title')}
      </h1>

      {submitted ? (
        <div className="w-full max-w-sm text-center">
          <p className="text-content-secondary mb-8 leading-relaxed">
            {t('auth.forgot_password_email_sent')}
          </p>
          <Link
            to="/login"
            className="text-sm text-accent-default hover:text-accent-hover"
          >
            {t('auth.back_to_login')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="w-full max-w-sm mt-4">
          <div className="mb-6">
            <label htmlFor="email" className="block text-sm font-medium text-content-primary mb-2">
              {t('auth.forgot_password_email_placeholder')}
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.forgot_password_email_placeholder')}
              disabled={isLoading}
              className="w-full h-12 px-3 rounded border border-border-default bg-bg-secondary text-content-primary placeholder-content-tertiary focus:outline-none focus:ring-2 focus:ring-accent-default disabled:opacity-50"
              autoComplete="email"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || !email}
            className="w-full h-12 bg-accent-default text-white font-medium rounded hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors mb-4"
          >
            {isLoading ? t('auth.submitting') : t('auth.forgot_password_submit')}
          </button>

          <div className="text-center">
            <Link
              to="/login"
              className="text-sm text-accent-default hover:text-accent-hover"
            >
              {t('auth.back_to_login')}
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
