# Contract: i18n Namespace & Translation Keys

**Module**: 001-frontend-pwa-shell
**Status**: Draft
**Date**: 2026-03-23
**Audience**: All modules that add UI text to the app

---

## Purpose

This contract defines how translation keys are structured, where locale files live, and what rules all modules must follow when adding translated text. Module 1 establishes the i18n framework; every subsequent module adds keys following this contract.

---

## File Structure

```
src/
└── i18n/
    ├── index.ts              # i18next initialization and configuration
    └── locales/
        ├── ar.json           # Arabic translations (flat or nested JSON)
        └── en.json           # English translations (flat or nested JSON)
```

All translations for the entire app live in these two files. Module 1 does not use per-namespace file splitting (e.g., no `ar/common.json` + `ar/expenses.json`). If the files grow beyond maintainability in later modules, splitting is a future refactor outside this contract's scope.

---

## Namespace Convention

Translation keys use **dot-separated namespaces** that correspond to functional areas of the app. The top-level namespace identifies the module or concern; nested keys identify specific strings.

### Key Format

```
<namespace>.<group?>.<key>
```

- **namespace**: A short identifier for the module or cross-cutting concern (e.g., `common`, `nav`, `expenses`, `voice`).
- **group** (optional): A sub-grouping within the namespace for organization.
- **key**: The specific string identifier. Use camelCase.

### Reserved Namespaces

| Namespace | Owner | Purpose |
|-----------|-------|---------|
| `common` | Module 1 | Shared labels used across the entire app (app name, generic actions like "save", "cancel", "back") |
| `nav` | Module 1 | Bottom navigation bar labels and header titles |
| `lang` | Module 1 | Language switcher labels and related UI text |
| `expenses` | Module 2 | Expense capture and review UI |
| `voice` | Module 3 | Voice recording and transcription UI |
| `sync` | Module 4 | Sync status and offline indicators |
| `auth` | Module 7 | Authentication and login UI |

Future modules must register new namespaces in this table before adding keys. Do not add keys to a namespace owned by another module without coordinating with that module's spec.

---

## Module 1 Key Structure

The following keys are defined by the shell scaffold. This is the complete set of keys that Module 1 delivers.

### `ar.json`

```json
{
  "common": {
    "appName": "عمليات الأركان الصوتية",
    "loading": "جارٍ التحميل...",
    "error": "حدث خطأ",
    "retry": "إعادة المحاولة"
  },
  "nav": {
    "home": "الرئيسية",
    "expenses": "المصروفات",
    "record": "تسجيل",
    "settings": "الإعدادات"
  },
  "lang": {
    "switchTo": "English",
    "currentLanguage": "العربية",
    "label": "اللغة"
  }
}
```

### `en.json`

```json
{
  "common": {
    "appName": "Pillars Voice Ops",
    "loading": "Loading...",
    "error": "An error occurred",
    "retry": "Retry"
  },
  "nav": {
    "home": "Home",
    "expenses": "Expenses",
    "record": "Record",
    "settings": "Settings"
  },
  "lang": {
    "switchTo": "العربية",
    "currentLanguage": "English",
    "label": "Language"
  }
}
```

---

## Rules

### 1. Key Parity

Every key that exists in `ar.json` **must** also exist in `en.json`, and vice versa. There must be no key present in one file but missing from the other. CI validation (when introduced) should enforce this with a JSON key comparison check.

### 2. No Hardcoded UI Text

All user-visible text in JSX **must** use the `t()` function from `react-i18next`. No raw string literals for UI text in component files. Developer-facing strings (console logs, error codes) are exempt.

```tsx
// Correct
<h1>{t('common.appName')}</h1>

// Incorrect
<h1>Pillars Voice Ops</h1>
```

### 3. Western Numerals Only

All numeric values displayed in the UI **must** use Western numerals (0-9), regardless of the active locale. Arabic-Indic numerals must never appear.

When using i18next interpolation with numeric values, configure `formatParams` on the interpolation or use a global i18next format function to force the `en-US` locale for number formatting:

```tsx
// In i18n configuration
i18n.init({
  interpolation: {
    escapeValue: false,
    format: (value, format, lng) => {
      if (typeof value === 'number') {
        return new Intl.NumberFormat('en-US').format(value);
      }
      return value;
    }
  }
});

// In components — numbers are automatically formatted with Western numerals
<span>{t('expenses.total', { amount: 1500 })}</span>
```

### 4. No Embedded HTML in Translation Values

Translation values must be plain text or use i18next interpolation syntax (`{{variable}}`). Do not embed HTML tags in translation strings. If rich formatting is needed, use the `Trans` component from `react-i18next` with component mapping.

```json
// Correct
{ "greeting": "Hello, {{name}}" }

// Incorrect
{ "greeting": "<strong>Hello</strong>, {{name}}" }
```

### 5. Key Naming Rules

- Use **camelCase** for all key segments: `common.appName`, not `common.app_name` or `common.AppName`.
- Keep keys semantically meaningful: `nav.home` not `nav.tab1`.
- Avoid overly generic keys: `common.text` is too vague; `common.loading` is specific enough.
- Maximum nesting depth: **3 levels** (e.g., `expenses.form.amountLabel`). Do not go deeper.

### 6. Pluralization

When pluralization is needed (future modules), use i18next's built-in plural suffixes:

```json
{
  "expenses": {
    "count_one": "{{count}} expense",
    "count_other": "{{count}} expenses"
  }
}
```

Arabic pluralization is complex (singular, dual, plural forms). Use i18next's Arabic plural rules, which handle `_zero`, `_one`, `_two`, `_few`, `_many`, `_other` suffixes.

---

## Access Pattern in Components

```tsx
import { useTranslation } from 'react-i18next';

function NavBar() {
  const { t } = useTranslation();

  return (
    <nav>
      <span>{t('nav.home')}</span>
      <span>{t('nav.expenses')}</span>
      <span>{t('nav.record')}</span>
      <span>{t('nav.settings')}</span>
    </nav>
  );
}
```

---

## Adding Keys (Guide for Future Modules)

1. Choose or register a namespace in the table above.
2. Add keys to **both** `ar.json` and `en.json` in alphabetical order within their namespace object.
3. Use the `t()` function to reference the key in components.
4. Verify key parity: every key in `ar.json` exists in `en.json` and vice versa.
5. Run the app in both languages and confirm all new text renders correctly in both RTL and LTR layouts.
