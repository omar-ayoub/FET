import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { formatCurrency } from '../utils/formatCurrency';
import { getSyncErrorMessage } from '../utils/syncErrors';
import type { ExpenseStatus, LocalExpense } from '../db/types';

const SHOW_LABELS_KEY = 'pillars-show-status-labels';

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status_labels_default } = useClientConfig();
  const [deleteConfirmUuid, setDeleteConfirmUuid] = useState<string | null>(null);

  const stored = localStorage.getItem(SHOW_LABELS_KEY);
  const showLabels = stored !== null ? stored !== 'false' : status_labels_default;

  const expenses = useLiveQuery(() =>
    db.expenses.orderBy('created_at').reverse().toArray()
  ) || [];

  const getStatusAccent = (status: ExpenseStatus): string => {
    switch (status) {
      case 'synced':             return 'border-s-green-500 dark:border-s-green-400';
      case 'pending_sync':       return 'border-s-orange-500 dark:border-s-orange-400';
      case 'error':              return 'border-s-yellow-500 dark:border-s-yellow-400';
      case 'permanently_failed': return 'border-s-red-500 dark:border-s-red-400';
      default:                   return 'border-s-gray-300 dark:border-s-gray-600';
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

  const handleDeleteExpense = async (uuid: string) => {
    await db.expenses.delete(uuid);
    setDeleteConfirmUuid(null);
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

      {/* ── Expense cards ──────────────────────────────────────── */}
      <div className="space-y-3">
        {expenses.map((expense) => {
          const isEditable = expense.status !== 'permanently_failed';
          return (
            <div
              key={expense.device_uuid}
              className={`p-4 rounded-lg border border-border-default border-s-4 ${getStatusAccent(expense.status)} bg-surface-elevated ${
                isEditable ? 'cursor-pointer hover:shadow-sm active:shadow-none transition-ui' : ''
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
                    <div className="font-semibold text-lg truncate">
                      {getDisplayVendor(expense) || t('common.unknown')}
                    </div>
                  </div>

                  {/* Per-card status label */}
                  {showLabels && (
                    <div className={`text-xs font-medium mt-0.5 ${getStatusTextColor(expense.status)}`}>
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
                  {formatCurrency(getDisplayAmount(expense), i18n.language)}
                </span>
                <span className="text-content-secondary">
                  {new Date(expense.created_at).toLocaleDateString(i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en')}
                </span>
              </div>

              {expense.status === 'error' && (
                <div className="mt-2 text-xs text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-900/20 p-2 rounded flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {getSyncErrorMessage(expense.failure_reason, t)}
                </div>
              )}

              {expense.status === 'permanently_failed' && (
                <div className="mt-3 pt-3 border-t border-red-200 dark:border-red-800/50">
                  <p className="text-xs text-red-700 dark:text-red-300 mb-2">
                    {t('expenses.permanently_failed_help')}
                  </p>
                  {deleteConfirmUuid === expense.device_uuid ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-content-secondary">{t('expenses.confirm_delete')}</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDeleteExpense(expense.device_uuid); }}
                        className="min-h-8 ps-3 pe-3 py-1 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-ui"
                      >
                        {t('expenses.confirm_delete_yes')}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDeleteConfirmUuid(null); }}
                        className="min-h-8 ps-3 pe-3 py-1 text-xs font-medium bg-surface-elevated text-content-primary rounded-lg border border-border-default hover:bg-gray-100 dark:hover:bg-gray-700 transition-ui"
                      >
                        {t('expenses.confirm_delete_no')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setDeleteConfirmUuid(expense.device_uuid); }}
                      className="min-h-8 ps-3 pe-3 py-1 text-xs font-medium text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition-ui"
                    >
                      {t('expenses.delete_expense')}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
