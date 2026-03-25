import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();

  const handleClick = () => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  };

  return (
    <button
      type="button"
      className="min-w-[44px] min-h-[44px] flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium text-white/90 hover:bg-white/10 active:bg-white/20 transition-colors"
      onClick={handleClick}
      aria-label={`${t('lang.label')}: ${t('lang.switchTo')}`}
    >
      {t('lang.switchTo')}
    </button>
  );
}
