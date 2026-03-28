import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useAuth } from '../contexts/AuthContext';
import { useSyncService } from '../hooks/useSyncService';
import { formatCurrency } from '../utils/formatCurrency';
import type { ExpenseStatus, LocalExpense } from '../db/types';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { employee } = useAuth();
  const { triggerSync, isSyncing } = useSyncService();

  const pendingCount = useLiveQuery(() =>
    db.expenses.where('status').equals('pending_sync').count()
  ) || 0;

  const permanentlyFailedCount = useLiveQuery(() =>
    db.expenses.where('status').equals('permanently_failed').count()
  ) || 0;

  const showSyncBar = pendingCount > 0 || permanentlyFailedCount > 0;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayExpenses = useLiveQuery(() =>
    db.expenses
      .where('created_at')
      .aboveOrEqual(todayStart)
      .toArray()
  , [todayStart.getTime()]) || [];

  const recentExpenses = useLiveQuery(() =>
    db.expenses.orderBy('created_at').reverse().limit(5).toArray()
  ) || [];

  const todayTotal = todayExpenses.reduce((sum, e) => {
    const amount = e.amount ?? e.ai_extraction?.amount ?? 0;
    return sum + amount;
  }, 0);

  const todayCount = todayExpenses.length;

  const getDisplayVendor = (e: LocalExpense): string | null =>
    e.vendor || e.ai_extraction?.vendor || null;
  const getDisplayAmount = (e: LocalExpense): number | null =>
    e.amount ?? e.ai_extraction?.amount ?? null;

  const getStatusDot = (status: ExpenseStatus): string => {
    switch (status) {
      case 'synced': return 'bg-green-500 dark:bg-green-400';
      case 'pending_sync': return 'bg-orange-500 dark:bg-orange-400';
      case 'error': return 'bg-yellow-500 dark:bg-yellow-400';
      case 'permanently_failed': return 'bg-red-500 dark:bg-red-400';
      default: return 'bg-gray-400 dark:bg-gray-500';
    }
  };

  return (
    <div className="max-w-lg mx-auto ps-4 pe-4 py-6">
      {/* Sync Status Bar */}
      {showSyncBar && (
        <div className="mb-4 p-3 bg-surface-elevated rounded-lg border border-border-default">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              {pendingCount > 0 && (
                <span className="ps-2 pe-2 py-1 text-xs font-medium bg-orange-500 dark:bg-orange-400 text-white rounded-full">
                  {t('sync.pending_count', { count: pendingCount })}
                </span>
              )}
              {permanentlyFailedCount > 0 && (
                <span className="ps-2 pe-2 py-1 text-xs font-medium bg-red-500 dark:bg-red-400 text-white rounded-full">
                  {t('sync.permanently_failed_count', { count: permanentlyFailedCount })}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={triggerSync}
              disabled={isSyncing}
              className={`min-h-11 ps-3 pe-3 py-2 text-xs font-medium rounded transition-ui flex items-center gap-1.5 ${
                isSyncing
                  ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                  : 'bg-primary-600 text-white hover:bg-primary-700 dark:bg-primary-700 dark:hover:bg-primary-600'
              }`}
            >
              {isSyncing && (
                <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" />
              )}
              {isSyncing ? t('sync.syncing') : t('sync.sync_now')}
            </button>
          </div>
        </div>
      )}

      {/* Greeting */}
      {employee && (
        <p className="text-content-secondary mb-6 text-start">
          {t('common.greeting', { name: employee.name })}
        </p>
      )}

      {/* Record button */}
      <button
        type="button"
        onClick={() => navigate('/record')}
        className="w-full min-h-14 py-4 bg-primary-600 text-white rounded-xl font-semibold text-lg hover:bg-primary-700 active:bg-primary-800 focus-ring transition-ui flex items-center justify-center gap-3"
      >
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
        </svg>
        {t('home.record_expense')}
      </button>

      {/* Today's summary */}
      <div className="mt-6 p-4 bg-surface-elevated rounded-xl border border-border-default">
        <div className="mb-1">
          <span className="text-sm font-medium text-content-secondary">{t('home.today_total')}</span>
        </div>
        <div className="text-3xl font-bold text-content-primary">
          {formatCurrency(todayTotal)}
        </div>
        <div className="mt-1 text-sm text-content-secondary">
          {todayCount === 0
            ? t('home.no_expenses_today')
            : t('home.today_count', { count: todayCount })}
        </div>
      </div>

      {/* Recent expenses */}
      {recentExpenses.length > 0 && (
        <div className="mt-8">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-semibold text-content-primary">{t('home.recent')}</h2>
            <button
              type="button"
              onClick={() => navigate('/expenses')}
              className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
            >
              {t('home.view_all')}
            </button>
          </div>

          <div className="space-y-2">
            {recentExpenses.map((expense) => {
              const isEditable = expense.status !== 'permanently_failed';
              return (
                <div
                  key={expense.device_uuid}
                  className={`flex items-center justify-between p-3 bg-surface-elevated rounded-lg border border-border-default ${
                    isEditable ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600 transition-colors' : ''
                  }`}
                  onClick={isEditable ? () => navigate(`/review?expense=${expense.device_uuid}`) : undefined}
                  role={isEditable ? 'button' : undefined}
                  tabIndex={isEditable ? 0 : undefined}
                  onKeyDown={isEditable ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/review?expense=${expense.device_uuid}`);
                    }
                  } : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${getStatusDot(expense.status)}`}
                      title={t(`sync.expense_status_${expense.status}`, { defaultValue: expense.status })}
                      aria-label={t(`sync.expense_status_${expense.status}`, { defaultValue: expense.status })}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-content-primary truncate">
                        {getDisplayVendor(expense) || t('common.unknown')}
                      </div>
                      <div className="text-xs text-content-secondary">
                        {new Date(expense.created_at).toLocaleTimeString(i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ms-2">
                    <span className="text-sm font-medium text-content-primary">
                      {formatCurrency(getDisplayAmount(expense))}
                    </span>
                    {isEditable && (
                      <svg className="w-4 h-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
