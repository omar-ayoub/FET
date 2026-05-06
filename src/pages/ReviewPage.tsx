import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getExpense } from '../db/expenses';
import { ReviewForm } from '../components/ReviewForm';
import { Spinner } from '../components/Spinner';
import { useSyncService } from '../hooks/useSyncService';
import type { LocalExpense } from '../db/types';

export function ReviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { triggerSync } = useSyncService();
  const [expense, setExpense] = useState<LocalExpense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const expenseUuid = searchParams.get('expense');

  useEffect(() => {
    const loadExpense = async () => {
      if (!expenseUuid) {
        setError(t('review.error_no_uuid'));
        setLoading(false);
        return;
      }

      try {
        const loadedExpense = await getExpense(expenseUuid);
        if (!loadedExpense) {
          setError(t('review.error_not_found'));
        } else {
          setExpense(loadedExpense);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('review.error_load_failed'));
      } finally {
        setLoading(false);
      }
    };

    loadExpense();
  }, [expenseUuid]);

  const handleConfirmed = () => {
    // Auto-sync immediately after save if online
    triggerSync();
    const wasEditing = expense && expense.status !== 'draft';
    navigate(wasEditing ? '/expenses' : '/record');
  };

  const handleCancel = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 min-h-center">
        <Spinner size="md" />
        <p className="text-sm text-content-secondary">{t('common.loading')}</p>
      </div>
    );
  }

  if (error || !expense) {
    return (
      <div className="flex flex-col items-center justify-center min-h-center text-center ps-4 pe-4">
        <div className="w-16 h-16 mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-content-primary mb-2">{t('common.error')}</h2>
        <p className="text-content-secondary mb-4">{error || t('common.error')}</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="min-h-11 ps-4 pe-4 py-2 bg-surface-secondary text-content-primary rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 focus-ring-secondary transition-ui"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  return (
    <ReviewForm
      expense={expense}
      onConfirmed={handleConfirmed}
      onCancel={handleCancel}
    />
  );
}
