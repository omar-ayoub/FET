import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { formatCurrency } from '../utils/formatCurrency';
import type { ExpenseStatus, LocalExpense } from '../db/types';

const LEGEND_SEEN_KEY = 'pillars-status-legend-seen';
const SHOW_LABELS_KEY = 'pillars-show-status-labels';

const LEGEND_ITEMS: { status: ExpenseStatus; dot: string }[] = [
  { status: 'synced',             dot: 'bg-green-500 dark:bg-green-400' },
  { status: 'pending_sync',       dot: 'bg-orange-500 dark:bg-orange-400' },
  { status: 'error',              dot: 'bg-yellow-500 dark:bg-yellow-400' },
  { status: 'permanently_failed', dot: 'bg-red-500 dark:bg-red-400' },
  { status: 'draft',              dot: 'bg-gray-400 dark:bg-gray-500' },
];

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status_labels_default } = useClientConfig();

  const [showLegend, setShowLegend] = useState(
    () => !localStorage.getItem(LEGEND_SEEN_KEY)
  );
  const stored = localStorage.getItem(SHOW_LABELS_KEY);
  const showLabels = stored !== null ? stored !== 'false' : status_labels_default;

  const expenses = useLiveQuery(() =>
    db.expenses.orderBy('created_at').reverse().toArray()
  ) || [];

  const dismissLegend = () => {
    localStorage.setItem(LEGEND_SEEN_KEY, '1');
    setShowLegend(false);
  };

  const getStatusDot = (status: ExpenseStatus): string => {
    switch (status) {
      case 'synced':             return 'bg-green-500 dark:bg-green-400';
      case 'pending_sync':       return 'bg-orange-500 dark:bg-orange-400';
      case 'error':              return 'bg-yellow-500 dark:bg-yellow-400';
      case 'permanently_failed': return 'bg-red-500 dark:bg-red-400';
      default:                   return 'bg-gray-400 dark:bg-gray-500';
    }
  };

  const getStatusTextColor = (status: ExpenseStatus): string => {
    switch (status) {
      case 'synced':             return 'text-green-600 dark:text-green-400';
      case 'pending_sync':       return 'text-orange-600 dark:text-orange-400';
      case 'error':              return 'text-yellow-600 dark:text-yellow-400';
      case 'permanently_failed': return 'text-red-600 dark:text-red-400';
      default:                   return 'text-content-secondary';
    }
  };

  const getStatusColor = (status: ExpenseStatus): string => {
    switch (status) {
      case 'pending_sync':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
      case 'synced':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      case 'error':
        return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
      case 'permanently_failed':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      default:
        return 'text-content-secondary bg-surface-secondary border-border-default';
    }
  };

  const getDisplayVendor = (e: LocalExpense): string | null =>
    e.vendor || e.ai_extraction?.vendor || null;
  const getDisplayAmount = (e: LocalExpense): number | null =>
    e.amount ?? e.ai_extraction?.amount ?? null;
  const getDisplayCategory = (e: LocalExpense): string | null =>
    e.category || e.ai_extraction?.category || null;

  if (expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-center text-center ps-4 pe-4">
        <div className="w-20 h-20 rounded-full bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center mb-5">
          <svg className="w-10 h-10 text-primary-400 dark:text-primary-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-content-primary mb-1">{t('expenses.empty_title')}</h2>
        <p className="text-sm text-content-secondary mb-6">{t('expenses.empty_body')}</p>
        <Link
          to="/record"
          className="min-h-12 ps-6 pe-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 active:bg-primary-800 focus-ring transition-ui"
        >
          {t('expenses.empty_cta')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto ps-4 pe-4 py-6">

      {/* ── One-time color legend ──────────────────────────────── */}
      {showLegend && (
        <div className="mb-4 p-3 bg-surface-elevated rounded-xl border border-border-default">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
              {t('expenses.legend_title')}
            </span>
            <button
              type="button"
              onClick={dismissLegend}
              className="min-h-8 min-w-8 flex items-center justify-center text-content-secondary hover:text-content-primary rounded focus-ring-secondary transition-ui"
              aria-label={t('expenses.legend_dismiss')}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {LEGEND_ITEMS.map(({ status, dot }) => (
              <div key={status} className="flex items-center gap-1.5">
                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${dot}`} />
                <span className="text-xs text-content-primary">
                  {t(`sync.expense_status_${status}`, { defaultValue: status })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Expense cards ──────────────────────────────────────── */}
      <div className="space-y-3">
        {expenses.map((expense) => {
          const isEditable = expense.status !== 'permanently_failed';
          return (
            <div
              key={expense.device_uuid}
              className={`p-4 rounded-lg border-2 ${getStatusColor(expense.status)} ${
                isEditable ? 'cursor-pointer hover:shadow-md active:shadow-sm transition-shadow' : ''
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
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${getStatusDot(expense.status)}`}
                      title={t(`sync.expense_status_${expense.status}`, { defaultValue: expense.status })}
                      aria-label={t(`sync.expense_status_${expense.status}`, { defaultValue: expense.status })}
                    />
                    <div className="font-semibold text-lg truncate">
                      {getDisplayVendor(expense) || t('common.unknown')}
                    </div>
                  </div>

                  {/* Per-card status label */}
                  {showLabels && (
                    <div className={`text-xs font-medium mt-0.5 ms-4 ${getStatusTextColor(expense.status)}`}>
                      {t(`sync.expense_status_${expense.status}`, { defaultValue: expense.status })}
                    </div>
                  )}

                  {getDisplayCategory(expense) && (
                    <div className="text-sm text-content-secondary mt-0.5">
                      {t(`review.category.${getDisplayCategory(expense)}`, { defaultValue: getDisplayCategory(expense)! })}
                    </div>
                  )}
                </div>
                {isEditable && (
                  <svg className="w-5 h-5 text-gray-400 dark:text-gray-500 ms-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
              </div>

              {expense.raw_transcription && (
                <p className="text-sm text-content-secondary mb-2 line-clamp-2 text-start">
                  {expense.raw_transcription}
                </p>
              )}

              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">
                  {formatCurrency(getDisplayAmount(expense))}
                </span>
                <span className="text-content-secondary">
                  {new Date(expense.created_at).toLocaleDateString(i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en')}
                </span>
              </div>

              {expense.status === 'error' && expense.failure_reason && (
                <div className="mt-2 text-xs text-gray-700 dark:text-gray-300 bg-white/50 dark:bg-black/20 p-2 rounded">
                  {expense.failure_reason}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
