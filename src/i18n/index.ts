import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import arTranslations from './locales/ar.json';
import enTranslations from './locales/en.json';

const LANG_KEY = 'pillars-lang';

// Read stored language BEFORE i18n.init() to prevent flash of wrong-direction content
const storedLang = localStorage.getItem(LANG_KEY);
const initialLang = storedLang === 'ar' || storedLang === 'en' ? storedLang : 'ar';

// Set document attributes synchronously BEFORE React renders
document.documentElement.dir = initialLang === 'ar' ? 'rtl' : 'ltr';
document.documentElement.lang = initialLang;

i18n
  .use(initReactI18next)
  .init({
    lng: initialLang,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
      format: (value, format, lng) => {
        if (typeof value === 'number') {
          const locale = lng === 'ar' ? 'ar-u-nu-latn' : (lng ?? 'en');
          if (format === 'currency') {
            return new Intl.NumberFormat(locale, {
              style: 'currency',
              currency: 'EGP',
              numberingSystem: 'latn',
            }).format(value);
          }
          return new Intl.NumberFormat(locale, {
            numberingSystem: 'latn',
          }).format(value);
        }
        if (value instanceof Date) {
          const locale = lng === 'ar' ? 'ar-u-nu-latn' : (lng ?? 'en');
          return new Intl.DateTimeFormat(locale).format(value);
        }
        return String(value);
      },
    },
    resources: {
      ar: { translation: arTranslations },
      en: { translation: enTranslations },
    },
  });

// Sync document attributes whenever i18next language changes (defense-in-depth)
i18n.on('languageChanged', (lng: string) => {
  document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
});

export default i18n;
