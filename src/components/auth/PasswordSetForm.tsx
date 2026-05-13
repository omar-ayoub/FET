import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import { LockIcon, EyeIcon, EyeOffIcon, ArrowForwardIcon } from './icons';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

export interface PasswordSetFormProps {
  /** Async submit handler. Throws on error (caller maps to a translation key). */
  onSubmit: (password: string) => Promise<void>;
  /** Maps a thrown error to a translation key. */
  mapError?: (err: unknown) => string;
  submitLabel: string;
  submittingLabel: string;
}

export function PasswordSetForm({
  onSubmit,
  mapError,
  submitLabel,
  submittingLabel,
}: PasswordSetFormProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handle = async (e: React.FormEvent) => {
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
      await onSubmit(password);
    } catch (err) {
      setError(mapError ? mapError(err) : t('auth.token_invalid'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handle} className="flex flex-col gap-lg" noValidate>
      <PasswordField
        id="password"
        label={t('auth.new_password_placeholder')}
        value={password}
        onChange={setPassword}
        show={showPassword}
        onToggle={() => setShowPassword((s) => !s)}
        disabled={isLoading}
        autoComplete="new-password"
        toggleLabel={showPassword ? t('login.hide_password') : t('login.show_password')}
      />

      <PasswordStrengthMeter password={password} />

      <PasswordField
        id="confirm"
        label={t('auth.confirm_password_placeholder')}
        value={confirm}
        onChange={setConfirm}
        show={showPassword}
        disabled={isLoading}
        autoComplete="new-password"
      />

      {error && (
        <div
          role="alert"
          className="rounded border border-error bg-error-container/40 text-on-error-container px-md py-sm text-body-md"
        >
          {error}
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={isLoading}
        disabled={isLoading || !password || !confirm}
        iconEnd={<ArrowForwardIcon />}
      >
        {isLoading ? submittingLabel : submitLabel}
      </Button>
    </form>
  );
}

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle?: () => void;
  toggleLabel?: string;
  disabled?: boolean;
  autoComplete?: string;
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
  toggleLabel,
  disabled,
  autoComplete,
}: PasswordFieldProps) {
  return (
    <div className="flex flex-col gap-sm">
      <label htmlFor={id} className="text-label-lg text-on-surface-variant">
        {label}
      </label>
      <div className="relative flex items-center">
        <span className="absolute start-3 inset-y-0 flex items-center text-on-surface-variant pointer-events-none">
          <LockIcon />
        </span>
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••"
          disabled={disabled}
          autoComplete={autoComplete}
          required
          className={`w-full h-14 ps-11 ${
            onToggle ? 'pe-11' : 'pe-md'
          } bg-surface-container-highest border border-outline-variant rounded text-on-surface text-body-md placeholder:text-on-surface-variant/60 focus:outline-none focus:border-ember focus:ring-2 focus:ring-ember/35 disabled:opacity-50 transition-colors`}
        />
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            disabled={disabled}
            aria-label={toggleLabel}
            className="absolute end-3 inset-y-0 flex items-center text-on-surface-variant hover:text-on-surface transition-colors disabled:opacity-50"
          >
            {show ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>
    </div>
  );
}
