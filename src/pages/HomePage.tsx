import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useSyncService } from '../hooks/useSyncService';
import { formatCurrency } from '../utils/formatCurrency';
import { categoryFor } from '../lib/category';
import { Button, Card } from '../components/ui';
import { StatusPill } from '../components/StatusPill';
import type { LocalExpense } from '../db/types';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { triggerSync, isSyncing } = useSyncService();

  const pendingCount =
    useLiveQuery(() => db.expenses.where('status').equals('pending_sync').count()) || 0;
  const permanentlyFailedCount =
    useLiveQuery(() => db.expenses.where('status').equals('permanently_failed').count()) || 0;

  const showSyncBar = pendingCount > 0 || permanentlyFailedCount > 0;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayExpenses =
    useLiveQuery(
      () => db.expenses.where('created_at').aboveOrEqual(todayStart).toArray(),
      [todayStart.getTime()],
    ) || [];

  const recentExpenses =
    useLiveQuery(() => db.expenses.orderBy('created_at').reverse().limit(5).toArray()) || [];

  const todayTotal = todayExpenses.reduce((sum, e) => {
    const amount = e.amount ?? e.ai_extraction?.amount ?? 0;
    return sum + amount;
  }, 0);
  const todayCount = todayExpenses.length;

  const getDisplayVendor = (e: LocalExpense): string | null =>
    e.vendor || e.ai_extraction?.vendor || null;
  const getDisplayAmount = (e: LocalExpense): number | null =>
    e.amount ?? e.ai_extraction?.amount ?? null;
  const getDisplayCategory = (e: LocalExpense): string | null =>
    e.category || e.ai_extraction?.category || null;

  return (
    <div className="max-w-[1440px] mx-auto px-md md:px-xl py-lg flex flex-col gap-lg">
      {/* Record-first hero — primary action dominates, today total is glance-readable context */}
      <section className="flex flex-col items-center text-center gap-lg pt-lg">
        <Button
          variant="primary"
          onClick={() => navigate('/record')}
          className="h-16 px-xl text-label-lg"
          iconStart={<MicIcon />}
        >
          {t('home.record_expense')}
        </Button>

        {todayCount === 0 ? (
          <p className="text-body-md text-on-surface-variant">{t('home.no_expenses_today')}</p>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <span className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface tabular-nums-latn leading-none">
              {formatCurrency(todayTotal, i18n.language)}
            </span>
            <span className="text-label-md uppercase tracking-wider text-on-surface-variant">
              {t('home.today_total')} · {t('home.today_count', { count: todayCount })}
            </span>
          </div>
        )}
      </section>

      {/* Sync status row */}
      {showSyncBar && (
        <Card padding="md" className="flex items-center justify-between gap-md">
          <div className="flex items-center gap-md min-w-0">
            <CloudSyncIcon className="text-on-surface-variant flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-label-lg text-on-surface truncate">
                {pendingCount > 0
                  ? t('sync.pending_count', { count: pendingCount })
                  : t('sync.permanently_failed_count', { count: permanentlyFailedCount })}
              </div>
              {permanentlyFailedCount > 0 && pendingCount > 0 && (
                <div className="text-body-md text-error mt-1">
                  {t('sync.permanently_failed_count', { count: permanentlyFailedCount })}
                </div>
              )}
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={triggerSync}
            loading={isSyncing}
            disabled={isSyncing}
          >
            {isSyncing ? t('sync.syncing') : t('sync.sync_now')}
          </Button>
        </Card>
      )}

      {/* Recent expenses */}
      {recentExpenses.length > 0 && (
        <section className="flex flex-col gap-md">
          <div className="flex items-baseline justify-between border-b border-outline-variant pb-sm">
            <h3 className="text-headline-md text-on-surface">{t('home.recent')}</h3>
            <button
              type="button"
              onClick={() => navigate('/expenses')}
              className="text-label-md text-on-surface-variant hover:text-ember transition-colors"
            >
              {t('home.view_all')}
            </button>
          </div>

          <ul className="flex flex-col gap-md">
            {recentExpenses.map((expense) => {
              const cat = categoryFor(getDisplayCategory(expense));
              const isEditable = expense.status !== 'permanently_failed';
              const vendor = getDisplayVendor(expense) || t('common.unknown');
              const amount = getDisplayAmount(expense);
              const time = new Date(expense.created_at).toLocaleTimeString(
                i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en',
                { hour: '2-digit', minute: '2-digit' },
              );

              return (
                <li key={expense.device_uuid}>
                  <Card
                    accent={cat.key}
                    interactive={isEditable}
                    onClick={
                      isEditable ? () => navigate(`/review?expense=${expense.device_uuid}`) : undefined
                    }
                    {...(isEditable
                      ? {
                          role: 'button',
                          tabIndex: 0,
                          onKeyDown: (e: React.KeyboardEvent) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate(`/review?expense=${expense.device_uuid}`);
                            }
                          },
                        }
                      : {})}
                  >
                    <div className="flex items-start justify-between gap-md">
                      <div className="min-w-0">
                        <div className="text-label-lg text-on-surface truncate">{vendor}</div>
                        <div className="text-code text-on-surface-variant mt-1">
                          {time} • {t(cat.labelKey)}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="text-headline-md text-on-surface tabular-nums-latn">
                          {formatCurrency(amount, i18n.language)}
                        </span>
                        <StatusPill status={expense.status} />
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function MicIcon() {
  return (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3Zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14Z" />
    </svg>
  );
}

function CloudSyncIcon({ className }: { className?: string }) {
  return (
    <svg className={`w-6 h-6 ${className ?? ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 18a5 5 0 0 1-.7-9.95A7 7 0 0 1 19 9a4 4 0 0 1 0 8h-1" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 14h3v3M15 20h-3v-3" />
    </svg>
  );
}
