import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useHealthPoller } from '../hooks/useHealthPoller';
import { useSyncService } from '../hooks/useSyncService';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Header() {
  const { t } = useTranslation();
  const { triggerSync } = useSyncService();
  const { isOnline } = useHealthPoller(triggerSync);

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
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>
          <div
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              isOnline ? 'bg-green-400 dark:bg-green-500' : 'bg-red-400 dark:bg-red-500'
            }`}
            aria-live="polite"
            aria-label={isOnline ? t('sync.status_online') : t('sync.status_offline')}
          />
        </div>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
