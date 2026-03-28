import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { PinPad } from '../components/PinPad';
import type { LoginResult } from '../contexts/AuthContext';

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [rateLimitMinutes, setRateLimitMinutes] = useState<number>(0);

  const handleSubmit = async (pin: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const result: LoginResult = await login(pin);

      if (!result.success) {
        switch (result.error) {
          case 'invalid_credentials':
            setError(t('auth.invalid_pin'));
            break;
          case 'rate_limited':
            const minutes = Math.ceil(result.retryAfter / 60);
            setRateLimitMinutes(minutes);
            setError(t('auth.rate_limited', { minutes }));
            break;
          case 'network_error':
            setError(t('auth.network_error'));
            break;
        }
      }
    } catch (error) {
      setError(t('auth.network_error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-center text-center ps-4 pe-4">
      <h1 className="text-2xl font-bold text-content-primary mb-6">{t('auth.login_title')}</h1>
      <p className="text-content-secondary mb-8">{t('auth.enter_pin')}</p>
      <PinPad
        onSubmit={handleSubmit}
        disabled={isLoading || rateLimitMinutes > 0}
        error={error}
        maxLength={4}
      />
    </div>
  );
}
