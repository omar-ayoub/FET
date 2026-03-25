import { useTranslation } from 'react-i18next';

export function ExpensesPage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">{t('nav.expenses')}</h2>
      <p className="text-gray-600">{t('common.comingSoon')}</p>
    </div>
  );
}
