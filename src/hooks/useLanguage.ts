import { useState, useEffect } from 'react';
import i18n from '../i18n';

const LANG_KEY = 'pillars-lang';

export type AppLanguage = 'ar' | 'en';

export function useLanguage() {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === 'ar' || stored === 'en') {
      return stored;
    }
    return 'ar';
  });

  const isRTL = language === 'ar';

  const setLanguage = (lang: AppLanguage) => {
    if (lang !== 'ar' && lang !== 'en') {
      return;
    }

    localStorage.setItem(LANG_KEY, lang);
    i18n.changeLanguage(lang);
    setLanguageState(lang);
  };

  useEffect(() => {
    // Sync i18n with the stored language on mount.
    // Document attributes (dir, lang) are already set synchronously
    // in src/i18n/index.ts before React renders, and the languageChanged
    // listener keeps them in sync — so we only need to sync i18n state here.
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    language,
    setLanguage,
    isRTL,
  };
}
