import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { beginRegistration, isBiometricAvailable, isBiometricEnrolled } from '../services/webauthnService';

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
    } catch (err: any) {
      const msg: string = err?.name ?? err?.message ?? String(err);
      if (msg === 'NotAllowedError' || msg.includes('cancel') || msg.includes('abort')) {
        setError('Biometric setup was cancelled. Tap "Enable" to try again.');
      } else if (msg === 'InvalidStateError') {
        setError('A credential already exists for this device. Try logging in with biometrics instead.');
      } else {
        setError(`Setup failed: ${msg}`);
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

  // Check if biometric is available and not already enrolled
  const isAvailable = typeof window !== 'undefined' &&
    'PublicKeyCredential' in window &&
    !isBiometricEnrolled() &&
    !localStorage.getItem('pillars-webauthn-prompt-dismissed');

  if (!isAvailable) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-bg-primary rounded-lg shadow-lg max-w-md w-full">
        <div className="p-6">
          <h2 className="text-xl font-bold text-content-primary mb-2">
            {t('biometric.prompt_title')}
          </h2>
          <p className="text-content-secondary mb-6">
            {t('biometric.prompt_body')}
          </p>
          {error && (
            <div className="text-error-default text-sm mb-4">
              {error}
            </div>
          )}
        </div>

        <div className="bg-bg-secondary p-6 border-t border-border-default flex gap-3">
          <button
            onClick={handleNotNow}
            disabled={isLoading}
            className="flex-1 h-12 bg-bg-tertiary text-content-primary rounded hover:bg-border-default transition-colors font-medium disabled:opacity-50"
          >
            {t('biometric.not_now')}
          </button>
          <button
            onClick={handleEnable}
            disabled={isLoading}
            className="flex-1 h-12 bg-accent-default text-white rounded hover:bg-accent-hover transition-colors font-medium disabled:opacity-50"
          >
            {isLoading ? '...' : t('biometric.enable')}
          </button>
        </div>
      </div>
    </div>
  );
}
