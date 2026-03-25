import { useTranslation } from 'react-i18next';

export function HomePage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <div className="mb-6 text-6xl">✓</div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">{t('common.appName')}</h2>
      <p className="text-gray-600">{t('common.shellLoaded')}</p>
    </div>
  );
}
