const formatters = new Map<string, Intl.NumberFormat>();

let currentLanguage = 'en';

export function formatCurrency(amount: number | null, language?: string): string {
  if (amount === null) return '-';
  
  const lang = language === 'ar' ? 'ar-u-nu-latn' : 'en';
  
  if (lang !== currentLanguage) {
    formatters.clear();
    currentLanguage = lang;
  }
  
  let formatter = formatters.get(lang);
  if (!formatter) {
    formatter = new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'EGP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formatters.set(lang, formatter);
  }
  
  return formatter.format(amount);
}

export function updateCurrencyLanguage(language: string) {
  if (language !== currentLanguage) {
    formatters.clear();
    currentLanguage = language === 'ar' ? 'ar-u-nu-latn' : 'en';
  }
}
