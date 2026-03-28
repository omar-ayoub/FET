import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useHealthPoller } from '../hooks/useHealthPoller';
import { useSyncService } from '../hooks/useSyncService';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Header() {
  const { t } = useTranslation();
  const { triggerSync } = useSyncService();
  const { isOnline } = useHealthPoller(triggerSync);

  const pendingCount = useLiveQuery(() => 
    db.expenses.where('status').equals('pending_sync').count()
  ) || 0;

  const permanentlyFailedCount = useLiveQuery(() =>
    db.expenses.where('status').equals('permanently_failed').count()
  ) || 0;

  return (
    <header className="sticky top-0 pt-safe-top z-40 bg-[#1e3a5f] text-white">
      <div className="flex items-center justify-between h-14 ps-4 pe-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>
          
          <div className="flex items-center gap-2">
            <div 
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-green-400' : 'bg-red-400'
              }`}
            />
            <span className="text-sm">
              {isOnline ? t('sync.status_online') : t('sync.status_offline')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <span className="px-2 py-1 text-xs font-medium bg-orange-500 text-white rounded-full">
              {t('sync.pending_count', { count: pendingCount })}
            </span>
          )}

          {permanentlyFailedCount > 0 && (
            <span className="px-2 py-1 text-xs font-medium bg-red-500 text-white rounded-full">
              {t('sync.permanently_failed_count', { count: permanentlyFailedCount })}
            </span>
          )}

          <button
            onClick={triggerSync}
            className="px-3 py-1.5 text-xs font-medium bg-white text-[#1e3a5f] rounded hover:bg-gray-100 transition-colors"
            style={{ minHeight: '36px' }}
          >
            {t('sync.sync_now')}
          </button>

           <LanguageSwitcher />
         </div>
       </div>
     </header>
  );
}
