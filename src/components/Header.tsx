import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import { useHealthPoller } from '../hooks/useHealthPoller';
import { useSyncService } from '../hooks/useSyncService';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { triggerSync } = useSyncService();
  const { isOnline } = useHealthPoller(triggerSync);

  const isReviewPage = location.pathname === '/review';

  // Constitution Principle I: sync on app focus/resume
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [triggerSync]);

  return (
    <header className="sticky top-0 pt-safe-top z-40 bg-primary-600 dark:bg-primary-800 text-white">
      <div className="flex items-center justify-between h-14 ps-4 pe-4">
        {isReviewPage ? (
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className="flex items-center gap-1.5 min-h-11 -ms-2 ps-1 pe-2 rounded-lg active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            aria-label={t('review.back_to_expenses')}
          >
            <svg className="w-5 h-5 rtl:rotate-180" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
            <span className="text-sm font-semibold">{t('nav.expenses')}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>
            <div
              className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                isOnline ? 'bg-green-400 dark:bg-green-500' : 'bg-red-400 dark:bg-red-500'
              }`}
              aria-live="polite"
              aria-label={isOnline ? t('sync.status_online') : t('sync.status_offline')}
            />
          </div>
        )}

        <LanguageSwitcher />
      </div>
    </header>
  );
}
