import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import {
  beginRegistration,
  isBiometricAvailable,
  isBiometricEnrolled,
} from '../services/webauthnService';
import { Button } from './ui';
import { FingerprintIcon } from './auth/icons';

interface BiometricEnrollPromptProps {
  onDismiss: () => void;
}

export function BiometricEnrollPrompt({ onDismiss }: BiometricEnrollPromptProps) {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEnable = async () => {
    if (!token) return;

    setIsLoading(true);
    setError(null);

    try {
      const available = await isBiometricAvailable();
      if (!available) {
        setError(t('biometric.unavailable'));
        return;
      }

      await beginRegistration(token);
      onDismiss();
    } catch (err) {
      const e = err as { name?: string; message?: string };
      const msg = e?.name ?? e?.message ?? String(err);
      if (msg === 'NotAllowedError' || msg.includes('cancel') || msg.includes('abort')) {
        setError(t('biometric.enroll_cancelled'));
      } else if (msg === 'InvalidStateError') {
        setError(t('biometric.enroll_already_exists'));
      } else {
        setError(t('biometric.enroll_failed'));
      }
      console.error('Biometric enrollment failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNotNow = () => {
    localStorage.setItem('pillars-webauthn-prompt-dismissed', 'true');
    onDismiss();
  };

  const isAvailable =
    typeof window !== 'undefined' &&
    'PublicKeyCredential' in window &&
    !isBiometricEnrolled() &&
    !localStorage.getItem('pillars-webauthn-prompt-dismissed');

  if (!isAvailable) return null;

  return (
    <div
      className="fixed inset-0 bg-surface/80 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-md"
      onClick={handleNotNow}
      role="presentation"
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="biometric-prompt-title"
      >
        <div className="p-lg flex flex-col items-center text-center gap-md">
          <div className="w-16 h-16 rounded-full bg-ember/10 border-2 border-ember flex items-center justify-center text-ember">
            <FingerprintIcon />
          </div>
          <h2
            id="biometric-prompt-title"
            className="text-headline-md font-display text-on-surface"
          >
            {t('biometric.prompt_title')}
          </h2>
          <p className="text-body-md text-on-surface-variant">{t('biometric.prompt_body')}</p>
          {error && (
            <div
              role="alert"
              className="w-full rounded border border-error bg-error-container/40 text-on-error-container px-md py-sm text-body-md text-start"
            >
              {error}
            </div>
          )}
        </div>

        <div className="bg-surface-container-low p-md border-t border-outline-variant flex flex-col gap-sm">
          <Button
            variant="primary"
            fullWidth
            loading={isLoading}
            disabled={isLoading}
            onClick={handleEnable}
            iconStart={<FingerprintIcon />}
          >
            {isLoading ? t('biometric.enrolling') : t('biometric.enable')}
          </Button>
          <Button variant="ghost" fullWidth disabled={isLoading} onClick={handleNotNow}>
            {t('biometric.not_now')}
          </Button>
        </div>
      </div>
    </div>
  );
}
