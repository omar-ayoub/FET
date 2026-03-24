# Quickstart: Frontend PWA Shell & i18n Scaffold

**Module**: 001-frontend-pwa-shell
**Date**: 2026-03-24

## Prerequisites

- **Node.js 20+** (LTS) — required by Vite 6.x
- **npm 10+** or **pnpm 9+** — package manager
- A modern browser: Chrome 120+ (recommended for dev), Safari 17+ (for iOS testing)
- Optional: physical iOS device for safe-area / standalone PWA testing

## Setup

```bash
# Clone and switch to the feature branch
git clone <repo-url> && cd FET
git checkout 001-frontend-pwa-shell

# Install dependencies
npm install

# Start development server (service worker enabled via devOptions)
npm run dev
```

The app opens at `http://localhost:5173`. The service worker is active in dev mode for offline testing.

## Key Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| Dev server | `npm run dev` | Vite dev server with HMR and SW enabled |
| Build | `npm run build` | Production build to `dist/` |
| Preview | `npm run preview` | Serve production build locally (port 4173) |
| Unit tests | `npm test` | Vitest in watch mode |
| Unit tests (CI) | `npm run test:ci` | Vitest single run with coverage |
| E2E tests | `npm run test:e2e` | Playwright against preview server |
| Lint | `npm run lint` | ESLint with TypeScript rules |
| Type check | `npm run typecheck` | `tsc --noEmit` |

## Project Layout

```
src/
├── components/          # BaseLayout, Header, BottomNav, LanguageSwitcher
├── pages/               # HomePage, ExpensesPage (placeholder), RecordPage (placeholder), SettingsPage (placeholder)
├── i18n/
│   ├── index.ts         # i18next config with Western numeral enforcement
│   └── locales/         # ar.json + en.json
├── hooks/               # useLanguage (dir/lang/localStorage sync)
├── App.tsx              # Router + layout wrapper
├── main.tsx             # Entry point
└── index.css            # Tailwind directives + safe-area + font-variant-numeric
```

## Development Workflow

### Adding UI Text

All visible text uses `react-i18next`. See [contracts/i18n-namespace.md](contracts/i18n-namespace.md) for key naming rules.

```tsx
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t } = useTranslation();
  return <h1>{t('common.appName')}</h1>;
}
```

Add keys to **both** `src/i18n/locales/ar.json` and `en.json` — key parity is mandatory.

### RTL/LTR Styling

Use Tailwind's logical property utilities. Never use `pl-*`, `pr-*`, `ml-*`, `mr-*` for directional spacing.

```tsx
// Correct — adapts to dir attribute automatically
<div className="ps-4 me-2 text-start">

// Wrong — won't flip in RTL
<div className="pl-4 mr-2 text-left">
```

Reserve `rtl:` / `ltr:` variants for edge cases only (icon flipping, directional transforms).

### Testing Offline

1. Run `npm run build && npm run preview`
2. Open `http://localhost:4173` in Chrome
3. Open DevTools > Application > Service Workers — verify "activated and is running"
4. Check "Offline" in DevTools Network tab (or enable airplane mode on device)
5. Reload — the full app shell should load from cache

### Testing Language Switch

1. App defaults to Arabic (RTL)
2. Tap the language switcher in the header
3. Verify: layout flips to LTR, all text changes to English, numerals remain 0-9
4. Close and reopen — preference persists

### Testing PWA Install

- **Chrome**: Look for install icon in the address bar, or check DevTools > Application > Manifest
- **Safari iOS**: Share > Add to Home Screen (no `beforeinstallprompt` on Safari)
- **Standalone mode**: Launch from home screen — should open without browser chrome

## Verification Checklist

Before marking this module complete:

- [ ] `npm run build` succeeds with zero errors
- [ ] `npm run typecheck` passes (TypeScript strict mode)
- [ ] `npm test` passes (unit + integration)
- [ ] `npm run test:e2e` passes (offline, i18n, PWA audit)
- [ ] Lighthouse PWA score >= 90 on production build
- [ ] App loads offline after first visit (airplane mode test)
- [ ] Language switch works in both directions (ar→en, en→ar)
- [ ] No Arabic-Indic numerals anywhere in the rendered DOM
- [ ] All tap targets >= 44x44px on mobile viewport
- [ ] iOS safe-area insets handled (no content behind notch/home indicator)
- [ ] Standalone mode works when launched from home screen
- [ ] Precache total < 2MB

## Architecture Decisions

Key decisions are documented in [research.md](research.md):

1. **generateSW** over injectManifest — no custom SW logic needed in Module 1
2. **Tailwind built-in logical properties** over tailwindcss-rtl plugin — plugin is redundant for Tailwind 3.3+
3. **Triple-layer numeral defense** — `ar-u-nu-latn` locale + i18next format override + CSS font-variant-numeric
4. **Vitest + Playwright** — native Vite test integration + PWA/offline E2E capability
5. **Self-hosted fonts** — avoids CDN dependency for offline, eliminates runtime caching complexity
6. **Custom Tailwind safe-area config** — 15 lines of config vs. adding a plugin dependency

## Related Documents

- [spec.md](spec.md) — Feature specification
- [research.md](research.md) — Technology research and decisions
- [data-model.md](data-model.md) — Data entities (localStorage, cache, manifest)
- [contracts/i18n-namespace.md](contracts/i18n-namespace.md) — Translation key contract
- [contracts/layout-slots.md](contracts/layout-slots.md) — Base layout slot contract
