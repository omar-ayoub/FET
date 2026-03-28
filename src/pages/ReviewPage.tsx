import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getExpense } from '../db/expenses';
import { ReviewForm } from '../components/ReviewForm';
import type { LocalExpense } from '../db/types';

export function ReviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [expense, setExpense] = useState<LocalExpense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const expenseUuid = searchParams.get('expense');

  useEffect(() => {
    const loadExpense = async () => {
      if (!expenseUuid) {
        setError('No expense UUID provided');
        setLoading(false);
        return;
      }

      try {
        const loadedExpense = await getExpense(expenseUuid);
        if (!loadedExpense) {
          setError('Expense not found');
        } else {
          setExpense(loadedExpense);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load expense');
      } finally {
        setLoading(false);
      }
    };

    loadExpense();
  }, [expenseUuid]);

  const handleConfirmed = () => {
    navigate('/expenses');
  };

  const handleCancel = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary-200 border-t-primary-600"></div>
          <p className="mt-4 text-gray-600">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (error || !expense) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-16 h-16 mb-4 rounded-full bg-red-100 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">{t('common.error')}</h2>
        <p className="text-gray-600 mb-4">{error || t('common.error')}</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          style={{ minHeight: '44px' }}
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
