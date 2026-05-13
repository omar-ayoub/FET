import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resetPassword } from '../services/authService';
import { AuthShell } from '../components/auth/AuthShell';
import { PasswordSetForm } from '../components/auth/PasswordSetForm';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  if (!token) {
    return (
      <AuthShell title={t('auth.reset_password_title')}>
        <div
          role="alert"
          className="rounded border border-error bg-error-container/40 text-on-error-container px-md py-sm text-body-md"
        >
          {t('auth.token_invalid')}
        </div>
        <Link
          to="/login"
          className="self-center text-label-md text-on-surface-variant hover:text-ember underline decoration-outline-variant hover:decoration-ember transition-colors"
        >
          {t('auth.back_to_login')}
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.reset_password_title')}>
      <PasswordSetForm
        submitLabel={t('auth.reset_password_title')}
        submittingLabel={t('auth.submitting')}
        onSubmit={async (password) => {
          await resetPassword(token, password);
          navigate('/login', { state: { message: t('auth.reset_success') } });
        }}
        mapError={(err) => {
          const detail = (err as { detail?: string })?.detail ?? '';
          return detail.toLowerCase().includes('expir')
            ? t('auth.token_expired')
            : t('auth.token_invalid');
        }}
      />
      <Link
        to="/login"
        className="self-center text-label-md text-on-surface-variant hover:text-ember underline decoration-outline-variant hover:decoration-ember transition-colors"
      >
        {t('auth.back_to_login')}
      </Link>
    </AuthShell>
  );
}
