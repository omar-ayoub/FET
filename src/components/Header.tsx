import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Header() {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 pt-safe-top z-40 bg-[#1e3a5f] text-white">
      <div className="flex items-center justify-between h-14 ps-4 pe-4">
        <h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>
        <LanguageSwitcher />
      </div>
    </header>
  );
}
