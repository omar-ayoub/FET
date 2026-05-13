import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { forgotPassword } from '../services/authService';
import { Button } from '../components/ui';
import { AuthShell } from '../components/auth/AuthShell';
import { MailIcon, ArrowForwardIcon } from '../components/auth/icons';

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
    <AuthShell title={t('auth.forgot_password_title')}>
      {submitted ? (
        <>
          <div
            role="status"
            className="rounded border border-tertiary bg-tertiary-container/30 text-tertiary px-md py-md text-body-md leading-relaxed"
          >
            {t('auth.forgot_password_email_sent')}
          </div>
          <Link
            to="/login"
            className="self-center text-label-md text-on-surface-variant hover:text-ember underline decoration-outline-variant hover:decoration-ember transition-colors"
          >
            {t('auth.back_to_login')}
          </Link>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-lg" noValidate>
          <div className="flex flex-col gap-sm">
            <label htmlFor="email" className="text-label-lg text-on-surface-variant">
              {t('auth.forgot_password_email_placeholder')}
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
                disabled={isLoading}
                autoComplete="email"
                required
                className="w-full h-14 ps-11 pe-md bg-surface-container-highest border border-outline-variant rounded text-on-surface text-body-md placeholder:text-on-surface-variant/60 focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 disabled:opacity-50 transition-colors"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isLoading}
            disabled={isLoading || !email}
            iconEnd={<ArrowForwardIcon />}
          >
            {isLoading ? t('auth.submitting') : t('auth.forgot_password_submit')}
          </Button>

          <Link
            to="/login"
            className="self-center text-label-md text-on-surface-variant hover:text-ember underline decoration-outline-variant hover:decoration-ember transition-colors"
          >
            {t('auth.back_to_login')}
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
