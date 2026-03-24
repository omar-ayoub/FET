# Implementation Plan: Frontend PWA Shell & i18n Scaffold

**Branch**: `001-frontend-pwa-shell` | **Date**: 2026-03-24 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-frontend-pwa-shell/spec.md`

## Summary

Build the foundational React 18+ Progressive Web App shell using Vite 6.x, TypeScript strict mode, and Tailwind CSS 3.x. The shell provides: a mobile-first three-slot layout (header, scrollable content, bottom nav) with 44px tap targets and iOS safe-area handling; a Workbox-precached service worker that enables full offline access after first visit; bilingual i18n (Arabic default, English) with dynamic RTL/LTR switching and guaranteed Western numerals (0-9) everywhere; and a PWA manifest enabling standalone installation. This is Module 1 of 11 — the foundation that all subsequent modules build on.

## Technical Context

**Language/Version**: TypeScript 5.x strict mode (React 18+ with functional components and hooks only)
**Primary Dependencies**: Vite 6.x, vite-plugin-pwa v1.0+ (Workbox generateSW), React 18+, Tailwind CSS 3.x (built-in logical properties — no RTL plugin needed), react-i18next, i18next
**Storage**: `window.localStorage` only — single key `pillars-lang` for language preference. No database, no IndexedDB in this module.
**Testing**: Vitest (unit/integration with jsdom), Playwright (E2E with Chromium + WebKit), playwright-lighthouse (automated Lighthouse PWA audit), @testing-library/react (component tests)
**Target Platform**: Mobile-first PWA — Chrome Android, Safari iOS 16.4+, Chrome Desktop
**Project Type**: Web application (frontend-only in Module 1; backend added in Module 6)
**Performance Goals**: Lighthouse PWA score >= 90 (SC-001), first load < 3s on 3G (SC-002), cached load < 1s (SC-003), language switch < 300ms (SC-004)
**Constraints**: Full offline after first visit (SC-005), all interactive elements >= 44x44px tap target (SC-006), iOS safe-area inset handling (FR-012), Western numerals only — Arabic-Indic numerals prohibited (FR-009)
**Scale/Scope**: 4 placeholder routes (Home, Expenses, Record, Settings), 2 locale files (ar.json, en.json), precache budget < 2MB total

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Design Check

| Principle | Relevant? | Status | Notes |
|-----------|-----------|--------|-------|
| **I. Offline-First Architecture** | YES | PASS | Service worker with Workbox precaching caches all shell assets. App shell loads fully offline after first visit. No API calls in Module 1. `registerType: 'autoUpdate'` handles transparent SW updates. iOS eviction handled gracefully via re-caching. |
| **II. Human-in-the-Loop Review** | NO | N/A | No AI output in Module 1. Applies starting Module 8. |
| **III. Self-Learning AI** | NO | N/A | No AI extraction in Module 1. Applies starting Module 8. |
| **IV. Bilingual Arabic/English UX** | YES | PASS | react-i18next with `ar` (default) and `en` locales. Dynamic RTL/LTR via `document.documentElement.dir`. Tailwind CSS 3.3+ logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`) for automatic mirroring. Arabic-Indic numerals prevented via triple-layer defense: `ar-u-nu-latn` locale identifier, i18next format function override with `numberingSystem: 'latn'`, CSS `font-variant-numeric: normal`. |
| **V. Audio Format Safety** | NO | N/A | No audio recording in Module 1. Applies starting Module 3. |
| **VI. Idempotent Sync & UUID** | NO | N/A | No data sync in Module 1. Applies starting Module 10. |
| **VII. PIN Authentication** | NO | N/A | No authentication in Module 1. Applies starting Module 2. |
| **VIII. Strict Tech Stack** | YES | PASS | React 18+ (functional components, hooks only), Vite 6.x+ with vite-plugin-pwa v1.0+, Tailwind CSS 3.x, TypeScript strict mode. All choices match the mandated stack exactly. No Next.js, no CRA, no class components. |

**Gate Result**: PASS — All relevant principles satisfied. No violations.

### Post-Design Re-Check

| Principle | Status | Design Artifact |
|-----------|--------|-----------------|
| **I. Offline-First** | PASS | research.md §1 (vite-plugin-pwa config with generateSW, globPatterns covers all asset types including fonts/locale files, navigateFallback for SPA routing). data-model.md §2 (precache lifecycle including iOS eviction re-caching). |
| **IV. Bilingual UX** | PASS | research.md §2 (Tailwind logical properties, no RTL plugin dependency), §3 (triple-layer numeral prevention with code samples). contracts/i18n-namespace.md (key structure, Rules §3 Western numerals only). contracts/layout-slots.md (RTL mirroring table). data-model.md §1 (language preference validation, lifecycle, side effects). |
| **VIII. Tech Stack** | PASS | All chosen technologies match constitutional mandates. No substitutions. Tailwind's built-in logical properties replace the previously-expected RTL plugin (research.md §2 documents that the plugin is redundant for Tailwind 3.3+; this is a simplification, not a substitution). |

**Post-Design Gate Result**: PASS — No violations. No complexity tracking entries needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-frontend-pwa-shell/
├── plan.md              # This file
├── spec.md              # Feature specification (complete)
├── research.md          # Phase 0 output (complete — 6 research areas)
├── data-model.md        # Phase 1 output (complete — 3 entities)
├── quickstart.md        # Phase 1 output (developer setup guide)
├── contracts/
│   ├── i18n-namespace.md    # i18n key structure contract
│   └── layout-slots.md     # Base layout slot contract
├── checklists/
│   └── requirements.md     # Spec quality checklist (passed)
└── tasks.md             # Phase 2 output (created by /speckit.tasks — NOT by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── main.tsx                 # App entry point — i18n init, React root mount
├── App.tsx                  # Router setup, BaseLayout wrapper
├── vite-env.d.ts            # Vite TypeScript declarations
├── index.css                # Tailwind directives, safe-area resets, font-variant-numeric
│
├── components/
│   ├── BaseLayout.tsx       # Three-slot layout: Header + Main + BottomNav
│   ├── Header.tsx           # 56px app bar: title (start) + lang switcher (end)
│   ├── BottomNav.tsx        # 64px fixed bottom nav: 4 tabs with 44px tap targets
│   └── LanguageSwitcher.tsx # Toggle button (ar ↔ en) with localStorage persistence
│
├── i18n/
│   ├── index.ts             # i18next initialization, format function, locale detection
│   └── locales/
│       ├── ar.json          # Arabic translations (common, nav, lang namespaces)
│       └── en.json          # English translations (matching key parity)
│
├── pages/
│   ├── HomePage.tsx         # Placeholder welcome screen
│   ├── ExpensesPage.tsx     # Placeholder (Module 2)
│   ├── RecordPage.tsx       # Placeholder (Module 3)
│   └── SettingsPage.tsx     # Placeholder (future)
│
└── hooks/
    └── useLanguage.ts       # Custom hook: language get/set, dir/lang attribute sync

public/
├── fonts/                   # Self-hosted Arabic + Latin WOFF2 fonts
└── icons/                   # PWA icons: 192x192, 512x512, maskable

tests/
├── unit/
│   ├── i18n.test.ts         # Numeral formatting assertions, locale fallback
│   └── useLanguage.test.ts  # Language persistence, validation, dir/lang sync
├── integration/
│   └── LanguageSwitcher.test.tsx  # Component test with @testing-library/react
└── e2e/
    ├── offline.spec.ts      # Service worker caching, offline reload
    ├── i18n.spec.ts         # Language switch, RTL/LTR flip, numeral check
    └── pwa-audit.spec.ts    # Lighthouse PWA score >= 90

# Root config files
index.html                   # SPA entry with viewport-fit=cover, manifest link
vite.config.ts               # Vite + VitePWA plugin + Vitest config
tailwind.config.ts           # Extended with safe-area utilities, content paths
tsconfig.json                # TypeScript strict mode
postcss.config.ts            # Tailwind + autoprefixer
playwright.config.ts         # Chromium + WebKit projects, preview server
package.json                 # Dependencies and scripts
```

**Structure Decision**: Single frontend project at the repo root (`src/`). No `frontend/` subdirectory — Module 1 is frontend-only, and the backend (Module 6) will be added later in a separate `backend/` directory following the web application option. This avoids unnecessary nesting for the first 5 modules which are all frontend.

## Complexity Tracking

> No constitution violations detected. Table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *(none)* | — | — |
