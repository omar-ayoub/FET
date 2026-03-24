import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function BaseLayout() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col min-h-screen-safe bg-gray-50 ps-safe-left pe-safe-right">
      <header className="sticky top-0 pt-safe-top z-40 bg-[#1e3a5f] text-white">
        <div className="flex items-center justify-between h-14 ps-4 pe-4">
          <h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto p-4 pb-20">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 inset-x-0 pb-safe-bottom z-40 bg-white border-t border-gray-200">
        <div className="flex items-center justify-around h-16">
          <span className="text-gray-500 text-sm">{t('nav.home')}</span>
          <span className="text-gray-500 text-sm">{t('nav.expenses')}</span>
          <span className="text-gray-500 text-sm">{t('nav.record')}</span>
          <span className="text-gray-500 text-sm">{t('nav.settings')}</span>
        </div>
      </nav>
    </div>
  );
}
