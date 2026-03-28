import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { ExpenseStatus, LocalExpense } from '../db/types';

export function ExpensesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const expenses = useLiveQuery(() => 
    db.expenses.orderBy('created_at').reverse().toArray()
  ) || [];

  const getStatusColor = (status: ExpenseStatus): string => {
    switch (status) {
      case 'pending_sync':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'synced':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'error':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'permanently_failed':
        return 'text-red-600 bg-red-50 border-red-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: ExpenseStatus): string => {
    switch (status) {
      case 'synced':
        return '✓';
      case 'error':
        return '⚠';
      case 'permanently_failed':
        return '✗';
      default:
        return '';
    }
  };

  const formatCurrency = (amount: number | null, currency: string | null): string => {
    if (amount === null) return '-';
    const symbol = currency || 'EGP';
    return `${symbol} ${amount.toFixed(2)}`;
  };

  // For drafts, fall back to ai_extraction data since top-level fields aren't set yet
  const getDisplayVendor = (e: LocalExpense): string | null =>
    e.vendor || e.ai_extraction?.vendor || null;
  const getDisplayAmount = (e: LocalExpense): number | null =>
    e.amount ?? e.ai_extraction?.amount ?? null;
  const getDisplayCategory = (e: LocalExpense): string | null =>
    e.category || e.ai_extraction?.category || null;

  if (expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="text-gray-400 mb-4">
          <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012 0h3a2 2 0 012 0v3a2 2 0 01-2 2H9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 14l2-2m0 0l-2 2m2-2H9m0 4l-2-2m0 0l2 2" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">{t('nav.expenses')}</h2>
        <p className="text-gray-600">{t('common.comingSoon')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('nav.expenses')}</h1>

      <div className="space-y-4">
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
                  <div className="font-semibold text-lg truncate">
                    {getDisplayVendor(expense) || t('common.unknown')}
                  </div>
                  {getDisplayCategory(expense) && (
                    <div className="text-sm text-gray-600">
                      {t(`review.category.${getDisplayCategory(expense)}`, { defaultValue: getDisplayCategory(expense)! })}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 ms-2 flex-shrink-0">
                  <span className="text-2xl">{getStatusIcon(expense.status)}</span>
                  {isEditable && (
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                </div>
              </div>

              {expense.raw_transcription && (
                <p className="text-sm text-gray-600 mb-2 line-clamp-2 text-start">
                  {expense.raw_transcription}
                </p>
              )}

              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">
                  {formatCurrency(getDisplayAmount(expense), expense.currency)}
                </span>
                <span className="text-gray-500">
                  {new Date(expense.created_at).toLocaleDateString()}
                </span>
              </div>

              {expense.status === 'error' && expense.failure_reason && (
                <div className="mt-2 text-xs text-gray-700 bg-white/50 p-2 rounded">
                  {expense.failure_reason}
                </div>
              )}

              {expense.status === 'permanently_failed' && (
                <div className="mt-2 text-xs text-red-700 font-medium">
                  {t('sync.permanently_failed_count', { count: 1 })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
