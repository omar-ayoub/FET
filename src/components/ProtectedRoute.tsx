import { useState, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { Spinner } from './Spinner';
import { OnboardingOverlay } from './OnboardingOverlay';
import { BiometricEnrollPrompt } from './BiometricEnrollPrompt';
import { requestLocationPermission } from '../services/locationService';

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      const onboardingDone = localStorage.getItem('pillars-onboarding-done');
      if (!onboardingDone) {
        setShowOnboarding(true);
        return;
      }
      const enrolled = localStorage.getItem('pillars-webauthn-enrolled') === 'true';
      const dismissed = localStorage.getItem('pillars-webauthn-prompt-dismissed') === 'true';
      if (!enrolled && !dismissed) {
        setShowBiometricPrompt(true);
      }
      requestLocationPermission();
    }
  }, [isAuthenticated, isLoading]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-center" aria-busy="true">
        <Spinner size="md" label={t('common.loading')} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <>
      {showOnboarding && (
        <OnboardingOverlay
          onDismiss={() => {
            setShowOnboarding(false);
            setShowBiometricPrompt(true);
          }}
        />
      )}
      {showBiometricPrompt && (
        <BiometricEnrollPrompt
          onDismiss={() => setShowBiometricPrompt(false)}
        />
      )}
      {!showOnboarding && !showBiometricPrompt && <Outlet />}
    </>
  );
}
