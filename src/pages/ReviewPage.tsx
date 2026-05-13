import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getExpense } from '../db/expenses';
import { ReviewForm } from '../components/ReviewForm';
import { Spinner } from '../components/Spinner';
import { Button } from '../components/ui';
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
    triggerSync();
    const wasEditing = expense && expense.status !== 'draft';
    navigate(wasEditing ? '/expenses' : '/record');
  };

  const handleCancel = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 min-h-[60vh]">
        <Spinner size="md" />
        <p className="text-body-md text-on-surface-variant">{t('common.loading')}</p>
      </div>
    );
  }

  if (error || !expense) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-md">
        <div className="w-16 h-16 mb-md rounded-full bg-error/10 border-2 border-error/40 flex items-center justify-center text-error">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-headline-md text-on-surface mb-sm">{t('common.error')}</h2>
        <p className="text-body-md text-on-surface-variant mb-md max-w-xs">
          {error || t('common.error')}
        </p>
        <Button variant="secondary" onClick={() => navigate(-1)}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  return (
    <ReviewForm expense={expense} onConfirmed={handleConfirmed} onCancel={handleCancel} />
  );
}
