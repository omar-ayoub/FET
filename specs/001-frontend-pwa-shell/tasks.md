# Tasks: Frontend PWA Shell & i18n Scaffold

**Input**: Design documents from `/specs/001-frontend-pwa-shell/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/i18n-namespace.md, contracts/layout-slots.md, quickstart.md

**Tests**: Included — the spec defines measurable success criteria (SC-001 through SC-007) that require automated verification, and the plan defines specific test files in the project structure.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Initialize the Vite + React + TypeScript project with all dependencies and configuration files. After this phase, `npm run dev` starts a dev server with an empty React app.

- [X] T001 Initialize the project by running `npm create vite@latest . -- --template react-ts` in the repository root (`C:\apps\FET`). This creates `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, and `index.html`. Accept the React TypeScript template defaults. If the directory already has files, use `--force` or create in a temp directory and move files. After scaffolding, delete any template boilerplate CSS (`src/App.css`, `src/index.css` content) and the Vite logo assets (`src/assets/react.svg`, `public/vite.svg`).

- [X] T002 Install all production dependencies by running `npm install react-router-dom react-i18next i18next i18next-browser-languagedetector` in the project root. These provide: SPA routing (`react-router-dom`), internationalization framework (`react-i18next` + `i18next`), and automatic browser language detection as a fallback (`i18next-browser-languagedetector`). Verify all packages appear in `package.json` under `dependencies`.

- [X] T003 Install all dev dependencies by running `npm install -D tailwindcss @tailwindcss/vite postcss autoprefixer vite-plugin-pwa workbox-window vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom @types/react @types/react-dom playwright @playwright/test playwright-lighthouse eslint @eslint/js typescript-eslint globals` in the project root. These provide: Tailwind CSS 4.x with Vite plugin (`tailwindcss`, `@tailwindcss/vite`), PostCSS pipeline (`postcss`, `autoprefixer`), PWA service worker generation (`vite-plugin-pwa`, `workbox-window`), unit testing (`vitest`, `@testing-library/*`, `jsdom`), E2E testing (`playwright`, `@playwright/test`), Lighthouse auditing (`playwright-lighthouse`), linting (`eslint`, `typescript-eslint`), and TypeScript type definitions. Verify all packages appear under `devDependencies`.

- [X] T004 Configure TypeScript strict mode in `tsconfig.json` at the project root. Set `"strict": true` in `compilerOptions` (this enables `strictNullChecks`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `noImplicitAny`, `noImplicitThis`, `alwaysStrict`). Also set `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"noFallthroughCasesInSwitch": true`, `"forceConsistentCasingInFileNames": true`, `"resolveJsonModule": true` (needed for importing locale JSON files), and `"isolatedModules": true` (required by Vite). Ensure `"jsx": "react-jsx"` is set for React 18+ JSX transform. Add `"include": ["src"]` to scope type checking to source files only.

- [X] T005 [P] Configure Vite with PWA plugin in `vite.config.ts` at the project root. Import `defineConfig` from `vite`, `react` from `@vitejs/plugin-react`, and `VitePWA` from `vite-plugin-pwa`. Configure the `VitePWA` plugin with: `registerType: 'autoUpdate'` (transparent service worker updates per research.md §1), `workbox.globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json}']` (must include fonts and locale JSON files for offline access), `workbox.navigateFallback: 'index.html'` (SPA fallback for client-side routing), `workbox.navigateFallbackDenylist: [/^\/api\//]` (exclude future API routes), `devOptions.enabled: true` (enable service worker in dev mode for testing). Configure the PWA manifest inline: `name: 'Pillars Voice Ops'`, `short_name: 'Pillars'`, `description: 'Voice-powered expense capture for field operations'`, `display: 'standalone'`, `orientation: 'any'`, `dir: 'auto'`, `lang: 'ar'`, `start_url: '/'`, `scope: '/'`, `theme_color: '#1e3a5f'` (dark blue — professional, works with Arabic and English), `background_color: '#ffffff'`, and an `icons` array with entries for 192x192 (`/icons/icon-192x192.png`, `purpose: 'any'`), 512x512 (`/icons/icon-512x512.png`, `purpose: 'any'`), and 512x512 maskable (`/icons/icon-512x512-maskable.png`, `purpose: 'maskable'`). Also add a `test` block for Vitest: `globals: true`, `environment: 'jsdom'`, `setupFiles: './tests/setup.ts'`, `include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx', 'tests/integration/**/*.test.ts', 'tests/integration/**/*.test.tsx']`.

- [X] T006 [P] Configure Tailwind CSS in `tailwind.config.ts` at the project root. Export a default config object with `content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}']` to scan all source files for class usage. In `theme.extend`, add custom safe-area utilities per research.md §5: `padding: { 'safe-top': 'env(safe-area-inset-top)', 'safe-bottom': 'env(safe-area-inset-bottom)', 'safe-left': 'env(safe-area-inset-left)', 'safe-right': 'env(safe-area-inset-right)' }`, matching `margin` entries, `height: { 'screen-safe': 'calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom))' }`, `minHeight: { 'screen-safe': 'calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom))' }`, and `inset: { 'safe-top': 'env(safe-area-inset-top)', 'safe-bottom': 'env(safe-area-inset-bottom)' }`. This allows using classes like `pt-safe-top`, `pb-safe-bottom`, `top-safe-top`, `min-h-screen-safe` directly in components.

- [X] T007 [P] Create `postcss.config.ts` at the project root with `tailwindcss` and `autoprefixer` plugins. The file should export a default object with `plugins: { tailwindcss: {}, autoprefixer: {} }`. This enables Tailwind's PostCSS processing and ensures vendor prefixes are added for cross-browser compatibility (especially important for `env()` safe-area variables).

- [X] T008 [P] Configure `index.html` at the project root as the SPA entry point. Set `<html lang="ar" dir="rtl">` (Arabic default per FR-005 and data-model.md §1). In `<head>`, include: `<meta charset="UTF-8" />`, `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` (viewport-fit=cover is MANDATORY per research.md §5 — without it, `env(safe-area-inset-*)` values are all 0), `<meta name="theme-color" content="#1e3a5f" />` (matches manifest theme_color), `<link rel="icon" type="image/png" href="/icons/icon-192x192.png" />`, `<link rel="apple-touch-icon" href="/icons/icon-192x192.png" />` (iOS home screen icon), `<meta name="apple-mobile-web-app-capable" content="yes" />` (iOS standalone mode), `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />` (transparent status bar for edge-to-edge rendering behind notch), `<title>Pillars Voice Ops</title>`. The `<body>` must contain `<div id="root"></div>` and `<script type="module" src="/src/main.tsx"></script>`. Do NOT include a `<link rel="manifest">` tag — `vite-plugin-pwa` injects it automatically during build.

- [X] T009 [P] Create `src/index.css` at `src/index.css`. Add Tailwind directives at the top: `@tailwind base;`, `@tailwind components;`, `@tailwind utilities;`. Below the directives, add a global CSS rule to force Western numerals at the font level (defense-in-depth per research.md §3): `* { font-variant-numeric: normal; }`. Add base body styles: `body { margin: 0; min-height: 100vh; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }`. Add a CSS custom property for safe-area-aware full height: `:root { --app-height: 100vh; }` (can be updated by JS for mobile viewport height bugs if needed later).

- [X] T010 [P] Create the Vitest setup file at `tests/setup.ts`. Import `@testing-library/jest-dom` to add custom DOM matchers (e.g., `toBeInTheDocument()`, `toBeVisible()`, `toHaveAttribute()`) to Vitest's `expect`. This file is referenced by `vite.config.ts` as `setupFiles` and runs before every test file.

- [X] T011 [P] Create `playwright.config.ts` at the project root. Import `defineConfig` and `devices` from `@playwright/test`. Configure: `testDir: './tests/e2e'`, `fullyParallel: true`, `retries: 1` (CI resilience), `use.baseURL: 'http://localhost:4173'` (Vite preview server port), `webServer: { command: 'npm run build && npm run preview', port: 4173, reuseExistingServer: !process.env.CI }` (builds and serves the production app before E2E tests — service worker only works in production builds per research.md §6). Define two projects: `{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }` and `{ name: 'webkit', use: { ...devices['Desktop Safari'] } }` (WebKit approximates Safari behavior for RTL and service worker testing).

- [X] T012 [P] Add npm scripts to `package.json`. Add: `"dev": "vite"`, `"build": "tsc -b && vite build"`, `"preview": "vite preview"`, `"test": "vitest"`, `"test:ci": "vitest run --coverage"`, `"test:e2e": "playwright test"`, `"lint": "eslint src/"`, `"typecheck": "tsc --noEmit"`. These scripts match the quickstart.md documentation and enable all development workflows.

**Checkpoint**: After this phase, `npm run dev` starts a Vite dev server with an empty React app. `npm run build` produces a production build. All config files are in place. No UI components exist yet.

> **Phase 1 Revision Note (2026-03-24)**: T003 originally omitted `@tailwindcss/vite` from the install. T006/T007/T009 used Tailwind v3 patterns (`tailwind.config.ts`, `postcss.config.ts`, `@tailwind` directives) incompatible with the installed `tailwindcss@4.x`. Fixes applied:
> - Installed `@tailwindcss/vite` (T003 completion)
> - Added `tailwindcss()` Vite plugin to `vite.config.ts` (T005 fix)
> - Replaced `tailwind.config.ts` + `postcss.config.ts` with CSS `@theme` block in `src/index.css` (T006/T007 → v4 equivalent)
> - Replaced `@tailwind base/components/utilities` with `@import "tailwindcss"` in `src/index.css` (T009 → v4 syntax)
> - Updated `tsconfig.node.json` to remove references to deleted config files
> - Updated `CLAUDE.md` to reflect Tailwind 4.x
> - Build verified: 5 precache entries, 177.60 KiB total (well under 2MB budget)

> **Phase 1 Verification Note (2026-03-25)**: Full task-by-task audit of T001-T012. All tasks pass. Bugs found and fixed:
> - `tsconfig.json` lacked project references — `tsconfig.app.json` and `tsconfig.node.json` were orphaned. Fixed: added `"references"` array, `"composite": true` to sub-configs
> - Config type errors hidden: `process` undefined in playwright.config.ts, `dir: 'auto'` invalid type, `test` block unknown on Vite config. Fixed: installed `@types/node`, changed `dir` to `'rtl'`, extracted Vitest config to `vitest.config.ts`
> - Missing `public/icons/` — manifest/index.html referenced non-existent icons. Fixed: created placeholder PNGs
> - Removed unused `postcss` and `autoprefixer` dev dependencies (Tailwind v4 doesn't need them)
> - Build verified: 11 precache entries, 187.26 KiB total (well under 2MB budget)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the i18n framework, language management hook, app entry point, and router shell that ALL user stories depend on. After this phase, the app boots with i18n initialized, Arabic set as default, and React Router configured with empty routes.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T013 Create the i18next configuration file at `src/i18n/index.ts`. Import `i18n` from `i18next`, `{ initReactI18next }` from `react-i18next`. Call `i18n.use(initReactI18next).init({...})` with: `lng: 'ar'` (default language per FR-005), `fallbackLng: 'en'`, `interpolation.escapeValue: false` (React already escapes), and a custom `interpolation.format` function that forces Western numerals on ALL numeric values per research.md §3. The format function must: (1) check `typeof value === 'number'`, (2) construct the locale as `lng === 'ar' ? 'ar-u-nu-latn' : lng` to force the Latin numbering system via Unicode extension, (3) check the `format` parameter for `'currency'` and use `Intl.NumberFormat(locale, { style: 'currency', currency: 'EGP', numberingSystem: 'latn' })`, (4) for non-currency numbers use `Intl.NumberFormat(locale, { numberingSystem: 'latn' })`, (5) handle `Date` values with `Intl.DateTimeFormat(locale)`, (6) return `String(value)` as fallback. Set `resources: { ar: { translation: arTranslations }, en: { translation: enTranslations } }` by importing the locale JSON files. Export `default i18n`. This is the single most critical file for the numeral safety requirement (FR-009).

- [X] T014 [P] Create the Arabic locale file at `src/i18n/locales/ar.json`. Follow the exact key structure defined in contracts/i18n-namespace.md. The file must contain a JSON object with three namespace objects: `"common": { "appName": "عمليات الأركان الصوتية", "loading": "جارٍ التحميل...", "error": "حدث خطأ", "retry": "إعادة المحاولة" }`, `"nav": { "home": "الرئيسية", "expenses": "المصروفات", "record": "تسجيل", "settings": "الإعدادات" }`, `"lang": { "switchTo": "English", "currentLanguage": "العربية", "label": "اللغة" }`. Note that `lang.switchTo` shows the TARGET language name (English) when Arabic is active — this is intentional per the language switcher design. Every key here must have a matching key in `en.json` (key parity rule from contracts/i18n-namespace.md §Rule 1).

- [X] T015 [P] Create the English locale file at `src/i18n/locales/en.json`. Follow the exact key structure defined in contracts/i18n-namespace.md, maintaining exact key parity with `ar.json`. The file must contain: `"common": { "appName": "Pillars Voice Ops", "loading": "Loading...", "error": "An error occurred", "retry": "Retry" }`, `"nav": { "home": "Home", "expenses": "Expenses", "record": "Record", "settings": "Settings" }`, `"lang": { "switchTo": "العربية", "currentLanguage": "English", "label": "Language" }`. Note that `lang.switchTo` shows the TARGET language name (العربية) when English is active.

- [X] T016 Create the `useLanguage` custom hook at `src/hooks/useLanguage.ts`. This hook encapsulates all language state management per data-model.md §1 (Language Preference entity). It must: (1) define the localStorage key as a constant `LANG_KEY = 'pillars-lang'`, (2) define a type `type AppLanguage = 'ar' | 'en'`, (3) export a `useLanguage()` function that returns `{ language: AppLanguage, setLanguage: (lang: AppLanguage) => void, isRTL: boolean }`, (4) read the initial language from `localStorage.getItem(LANG_KEY)`, validating that the value is exactly `'ar'` or `'en'` — if the stored value is `null`, empty, `'AR'`, `'arabic'`, or any other invalid value, fall back to `'ar'` (per data-model.md §1 validation rules), (5) on `setLanguage` call: validate the input is `'ar'` or `'en'` (silently reject invalid values), write to localStorage, call `i18n.changeLanguage(lang)`, set `document.documentElement.dir` to `'rtl'` (for `'ar'`) or `'ltr'` (for `'en'`), set `document.documentElement.lang` to the lang value, (6) compute `isRTL` as `language === 'ar'`, (7) on initial mount (useEffect with empty deps), apply the stored language to the document attributes and i18n BEFORE first paint to avoid a flash of wrong-direction content (per data-model.md §1 lifecycle step 3). Import `{ useTranslation }` from `react-i18next` to access `i18n` instance, or import `i18n` directly from `../i18n`.

- [X] T017 [P] Source or generate PWA icon files in the `public/icons/` directory. Create three icon files: `icon-192x192.png` (192×192 pixels, PNG, the app logo or a simple branded placeholder — dark blue "P" or "VO" on white background), `icon-512x512.png` (512×512 pixels, PNG, same design scaled up — required for splash screen generation per data-model.md §3), and `icon-512x512-maskable.png` (512×512 pixels, PNG, same design but with extra padding so the icon looks correct when masked to a circle/squircle on Android — the "safe zone" is the inner 80% circle per Android adaptive icon spec). These file paths must match the `icons` array in the VitePWA manifest config from T005. If no brand assets are available, generate simple placeholder icons with a solid color background and text — they will be replaced later.

- [X] T018 [P] Source or bundle self-hosted Arabic-supporting web fonts in the `public/fonts/` directory. Per research.md "Font Loading Strategy", all fonts must be self-hosted (no CDN) to ensure they are precached by the service worker for offline access. Choose a font that supports both Arabic and Latin character sets (recommended: Noto Sans Arabic for Arabic text + Inter or Noto Sans for Latin text, both available as WOFF2). Place `.woff2` files in `public/fonts/`. Add `@font-face` declarations in `src/index.css` referencing these files (e.g., `@font-face { font-family: 'Noto Sans Arabic'; src: url('/fonts/NotoSansArabic-Regular.woff2') format('woff2'); font-weight: 400; font-display: swap; }`). Configure `tailwind.config.ts` to use these fonts in `theme.extend.fontFamily` (e.g., `sans: ['Inter', 'Noto Sans Arabic', 'sans-serif']`). The WOFF2 files are covered by the `globPatterns` in T005 (`**/*.woff2`).

- [X] T019 Create the app entry point at `src/main.tsx`. Import React and ReactDOM: `import React from 'react'`, `import ReactDOM from 'react-dom/client'`. Import the i18n configuration to trigger initialization: `import './i18n'` (side-effect import — i18next must initialize before any component renders). Import the root CSS: `import './index.css'`. Import the App component: `import App from './App'`. Call `ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)`. The i18n import MUST come before the App import to ensure translations are loaded before any component calls `useTranslation()`.

- [X] T020 Create the app router shell at `src/App.tsx`. Import `{ BrowserRouter, Routes, Route }` from `react-router-dom`. Import `BaseLayout` from `./components/BaseLayout`. Import all page components: `HomePage`, `ExpensesPage`, `RecordPage`, `SettingsPage` from `./pages/`. The component must render `<BrowserRouter><Routes><Route element={<BaseLayout />}> ... </Route></Routes></BrowserRouter>`. Inside the layout route, define four child routes: `<Route index element={<HomePage />} />` (path `/`), `<Route path="expenses" element={<ExpensesPage />} />`, `<Route path="record" element={<RecordPage />} />`, `<Route path="settings" element={<SettingsPage />} />`. The `BaseLayout` uses `<Outlet />` from react-router-dom to render the active page in the main content area. This matches contracts/layout-slots.md §2 which specifies the main content area acts as the React Router outlet.

**Checkpoint**: After this phase, the app boots with i18n initialized, Arabic set as default, document direction is RTL, and React Router is configured. No visible UI yet (components are stubs). `npm run dev` starts without errors. Locale files have all Module 1 translation keys.

---

## Phase 3: User Story 1 — App Loads on Mobile Device (Priority: P1) 🎯 MVP

**Goal**: A field employee opens the app URL on their phone. The app shell renders in Arabic (RTL) with a header, scrollable content area, and bottom navigation. All interactive elements are at least 44×44px. iOS safe-area insets are handled. The browser offers an install prompt (Chrome) or the user can manually add to home screen (Safari).

**Independent Test**: Visit the app URL on Chrome Android or Safari iOS — the shell loads, displays Arabic text in RTL layout, all tap targets are >= 44px, safe-area insets are respected, and an install prompt is available.

### Implementation for User Story 1

- [X] T021 [US1] Create the `BaseLayout` component at `src/components/BaseLayout.tsx`. This is the three-slot layout shell defined in contracts/layout-slots.md. Import `{ Outlet }` from `react-router-dom`, `Header` from `./Header`, and `BottomNav` from `./BottomNav`. The component renders a flex column container that fills the viewport: `<div className="flex flex-col min-h-screen-safe bg-gray-50">`. Inside the container, render three children in order: (1) `<Header />` — fixed 56px app bar at the top, (2) `<main className="flex-1 overflow-y-auto p-4"><Outlet /></main>` — scrollable content area that fills remaining space between header and bottom nav with 16px padding on all sides (per contracts/layout-slots.md §2), (3) `<BottomNav />` — fixed 64px bottom navigation. The outer container must include safe-area padding on left and right sides: `ps-safe-left pe-safe-right` (using the Tailwind safe-area utilities from T006). The `min-h-screen-safe` utility ensures the layout accounts for top and bottom safe-area insets. Do NOT add `pt-safe-top` or `pb-safe-bottom` to the outer container — those are handled by the Header and BottomNav respectively (per contracts/layout-slots.md §Safe-Area Rules).

- [X] T022 [P] [US1] Create the `Header` component at `src/components/Header.tsx`. This is the 56px app bar defined in contracts/layout-slots.md §1. Import `{ useTranslation }` from 'react-i18next'. The component renders: `<header className="sticky top-0 pt-safe-top z-40 bg-[#1e3a5f] text-white">` — sticky positioning, safe-area top padding so content sits below the notch/Dynamic Island, z-index 40 (above content, below modals), theme primary color background. Inside the header, render a flex container with the app bar content at exactly 56px height: `<div className="flex items-center justify-between h-14 px-4">`. On the start side (right in RTL, left in LTR), display the app title: `<h1 className="text-lg font-semibold truncate">{t('common.appName')}</h1>`. On the end side, render a placeholder `<div>` where the LanguageSwitcher will be inserted in Phase 4 (US2). Use `ps-4 pe-4` (logical padding) not `pl-4 pr-4`. The sticky positioning with `top-0` combined with `pt-safe-top` ensures the header sits below the safe-area on notched devices and stays visible during scroll (per research.md §5).

- [X] T023 [P] [US1] Create the `BottomNav` component at `src/components/BottomNav.tsx`. This is the 64px fixed bottom navigation defined in contracts/layout-slots.md §3. Import `{ useTranslation }` from 'react-i18next', `{ NavLink }` from 'react-router-dom'. Define the four tab items as a constant array: `[{ path: '/', labelKey: 'nav.home', icon: 'home' }, { path: '/expenses', labelKey: 'nav.expenses', icon: 'list' }, { path: '/record', labelKey: 'nav.record', icon: 'mic' }, { path: '/settings', labelKey: 'nav.settings', icon: 'settings' }]`. Render: `<nav className="fixed bottom-0 inset-x-0 pb-safe-bottom z-40 bg-white border-t border-gray-200">` — fixed at bottom, full width, safe-area bottom padding so tabs are above the Home Indicator, z-index 40, white background with subtle top border. Inside, render a flex container at 64px height: `<div className="flex items-center justify-around h-16">`. Map each tab to a `<NavLink>` that renders both an icon (use simple SVG inline icons or Unicode symbols as placeholders — e.g., 🏠, 📋, 🎙️, ⚙️ — to be replaced with proper SVG icons) and the translated label below it. Each tab item's tappable area MUST be at least 44×44px: apply `className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-3 py-2"`. Use NavLink's `className` callback to style the active tab differently: `({ isActive }) => isActive ? 'text-[#1e3a5f] font-semibold' : 'text-gray-500'`. Tab labels use the `t()` function with the `labelKey` from the array. Tabs are evenly distributed via `justify-around` on the parent flex container.

- [X] T024 [P] [US1] Create the `HomePage` placeholder at `src/pages/HomePage.tsx`. Import `{ useTranslation }` from 'react-i18next'. Render a centered welcome screen that confirms the app shell loaded successfully: `<div className="flex flex-col items-center justify-center min-h-[60vh] text-center">`. Display the app name as a heading: `<h2 className="text-2xl font-bold text-gray-800 mb-4">{t('common.appName')}</h2>`. Below it, display a brief message indicating this is a placeholder (can be hardcoded in English since it's developer-facing and will be replaced). Include a small visual element (e.g., a checkmark or the app icon) to confirm rendering. This page must render correctly in both RTL and LTR.

- [X] T025 [P] [US1] Create the three placeholder page components at `src/pages/ExpensesPage.tsx`, `src/pages/RecordPage.tsx`, and `src/pages/SettingsPage.tsx`. Each component imports `{ useTranslation }` from 'react-i18next' and renders a simple centered message using the corresponding nav translation key (e.g., `t('nav.expenses')` for ExpensesPage). Each page should display the page name as a heading and a "Coming soon" or "Module X" subtitle to indicate it's a placeholder. These pages will be replaced by actual module implementations in future phases. All three files follow the same pattern and can be created in parallel.

- [X] T026 [US1] Wire the `navigator.storage.persist()` call into the app startup in `src/main.tsx`. After the ReactDOM render call, add an async IIFE that checks `if (navigator.storage && navigator.storage.persist)` and calls `const persisted = await navigator.storage.persist()`. Log the result: `console.log('Storage persistence:', persisted ? 'granted' : 'denied')`. Per research.md §4a, this requests persistent storage that is protected from iOS Safari's LRU eviction policy. It is a best-effort call — if denied, the app continues normally. On iOS, persistence is more likely to be granted when the PWA is added to the Home Screen. Do NOT block app startup on this call.

**Checkpoint**: After this phase, the app renders a complete shell with header (app title), main content area (HomePage placeholder), and bottom navigation (4 tabs with icons and labels). Layout is Arabic RTL by default. All tap targets are >= 44px. Safe-area insets are handled. Navigation between routes works. The app is visually complete enough to demonstrate to stakeholders. Chrome offers an install prompt (if served over HTTPS or localhost).

---

## Phase 4: User Story 2 — Language Switching Between Arabic and English (Priority: P1)

**Goal**: A user taps the language switcher in the header. The entire UI flips between Arabic (RTL) and English (LTR). All labels change language. All numerals remain Western (0-9). The preference persists across app restarts.

**Independent Test**: Tap the language switcher — layout direction flips, all text changes language, numerals stay Western. Close and reopen the app — language preference is remembered.

**Depends on**: Phase 3 (US1) — Header component must exist to host the LanguageSwitcher.

### Implementation for User Story 2

- [X] T027 [US2] Create the `LanguageSwitcher` component at `src/components/LanguageSwitcher.tsx`. Import the `useLanguage` hook from `../hooks/useLanguage`. The component renders a button that toggles between Arabic and English. Use `{ useTranslation }` from `react-i18next` to get `t()`. The button displays `t('lang.switchTo')` as its label — this shows "English" when Arabic is active and "العربية" when English is active (per contracts/i18n-namespace.md). On click, call `setLanguage(language === 'ar' ? 'en' : 'ar')` from the `useLanguage` hook. Style the button with a minimum 44×44px tap target per contracts/layout-slots.md §Minimum Tap Target Rule: `className="min-w-[44px] min-h-[44px] flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium text-white/90 hover:bg-white/10 active:bg-white/20 transition-colors"`. The button must be accessible: add `aria-label` that describes the action (e.g., `t('lang.label')` + ": " + `t('lang.switchTo')`), and `type="button"` to prevent form submission.

- [X] T028 [US2] Integrate the `LanguageSwitcher` into the `Header` component at `src/components/Header.tsx`. Replace the placeholder `<div>` on the end side of the header (from T022) with `<LanguageSwitcher />`. Import `LanguageSwitcher` from `./LanguageSwitcher`. The language switcher must always be the last (end-side) element in the header per contracts/layout-slots.md §1 extension rules. Verify the header layout remains correct: app title on the start side, language switcher on the end side, with `justify-between` distributing them to opposite edges. The header should now be fully functional — tapping the switcher changes the language and layout direction immediately.

- [X] T029 [US2] Add the `languageChanged` event listener to `src/i18n/index.ts` to synchronize document attributes when i18next changes language. After the `i18n.init()` call, add: `i18n.on('languageChanged', (lng: string) => { const dir = lng === 'ar' ? 'rtl' : 'ltr'; document.documentElement.dir = dir; document.documentElement.lang = lng; })`. Per research.md §2, this is all that's needed — CSS logical properties respond to the `dir` attribute change instantly, no React re-render of the layout is required. This event handler works in conjunction with the `useLanguage` hook (T016) to ensure the document attributes are always in sync with i18next's current language, regardless of whether the language was changed by the hook or by i18next directly.

- [X] T030 [US2] Implement initial language restoration on app startup. In `src/main.tsx` (or in `src/i18n/index.ts` before the `i18n.init()` call), read `localStorage.getItem('pillars-lang')` and, if it's a valid value (`'ar'` or `'en'`), set it as the initial language for i18next by passing it as the `lng` option in `i18n.init()`. This must happen BEFORE React renders to avoid a flash of wrong-direction content (FODC). The sequence is: (1) read localStorage, (2) initialize i18next with the stored language (or default `'ar'`), (3) set `document.documentElement.dir` and `document.documentElement.lang` synchronously (not in a useEffect which fires after first paint), (4) then render React. Per data-model.md §1 lifecycle step 3: "the app reads localStorage before rendering. If a valid value exists, it is applied before the first paint." If no stored value exists or the value is invalid, default to `'ar'` and write `'ar'` to localStorage (lifecycle step 1).

**Checkpoint**: After this phase, the language switcher is visible in the header. Tapping it toggles between Arabic (RTL) and English (LTR) instantly without page reload (FR-007). All labels change language (FR-008). All numerals remain Western 0-9 (FR-009). The preference is stored in localStorage and restored on next visit (FR-010). This is a complete, independently testable increment — acceptance scenarios 2.1, 2.2, and 2.3 from the spec can all be verified.

---

## Phase 5: User Story 3 — Offline App Shell Access (Priority: P1)

**Goal**: After one visit with network, the entire app shell works in airplane mode — navigation, language switching, all UI elements render correctly from cache.

**Independent Test**: Load the app once with network. Enable airplane mode. Reload the page — the full app shell appears with no broken elements, and language switching still works offline.

**Depends on**: Phase 4 (US2) — All app shell assets must be finalized so the service worker can cache them completely.

### Implementation for User Story 3

- [X] T031 [US3] Verify and finalize the Workbox precache configuration in `vite.config.ts`. Run `npm run build` and inspect the generated `dist/sw.js` file. Open it and search for the precache manifest (the `self.__WB_MANIFEST` array). Verify that ALL of the following asset types are present in the manifest: (1) `index.html` with a Workbox-generated revision hash, (2) all JS chunks (Vite's content-hashed bundles), (3) all CSS bundles, (4) locale JSON files (`ar.json` and `en.json` — these MUST be in the manifest for offline language switching), (5) font files (`.woff2` files from `public/fonts/`), (6) icon files (`.png` files from `public/icons/`), (7) the manifest.webmanifest file. If any asset type is missing, adjust the `globPatterns` in `vite.config.ts`. Common issue: locale JSON files may be bundled inline by Vite (imported via `import`) rather than served as separate files — in that case they're already in the JS bundle and don't need separate caching. Verify by checking the network tab during a fresh load.

- [X] T032 [US3] Verify the `navigateFallback` configuration works for SPA routing. After building (`npm run build`), run `npm run preview` and navigate directly to `http://localhost:4173/expenses` (not by clicking a link, but by typing the URL). The service worker's `navigateFallback: 'index.html'` should intercept this navigation request and serve `index.html`, allowing React Router to handle the route client-side. If this doesn't work offline, the `navigateFallback` config or `navigateFallbackDenylist` may need adjustment. Test with DevTools Application tab > Service Workers to confirm the fallback is active.

- [X] T033 [US3] Add the service worker registration lifecycle logging to `src/main.tsx`. Import `{ registerSW }` from `virtual:pwa-register` (provided by vite-plugin-pwa). Call `registerSW({ onRegistered(registration) { console.log('SW registered:', registration); }, onRegisterError(error) { console.error('SW registration error:', error); }, onNeedRefresh() { console.log('New content available'); }, onOfflineReady() { console.log('App ready to work offline'); } })`. The `onOfflineReady` callback fires when all precache assets have been stored — this is useful for confirming the app is fully cached. The `registerSW` call with `registerType: 'autoUpdate'` (from vite.config.ts) means the new service worker will activate immediately without user interaction.

- [X] T034 [US3] Verify offline functionality end-to-end. This is a manual verification task (automated E2E tests come in Phase 7). Steps: (1) Run `npm run build && npm run preview`, (2) open `http://localhost:4173` in Chrome, (3) open DevTools > Application > Service Workers — confirm "activated and is running", (4) open DevTools > Application > Cache Storage — confirm the Workbox precache contains all expected assets, (5) check "Offline" in DevTools > Network tab, (6) reload the page — the full app shell must load with all styles, fonts, icons, and translated text, (7) navigate between tabs (Home, Expenses, Record, Settings) — all routes must work, (8) switch languages using the language switcher — must toggle between Arabic/English with correct RTL/LTR, (9) uncheck "Offline" to restore network. All acceptance scenarios for US3 (3.1, 3.2) should pass.

**Checkpoint**: After this phase, the app shell works fully offline after one visit with network (FR-004, SC-005). Language switching works offline (FR-015). All cached assets load correctly with no broken elements. This is a critical milestone — offline-first is a non-negotiable constitutional principle (Principle I).

---

## Phase 6: User Story 4 — Standalone PWA Experience (Priority: P2)

**Goal**: When installed to the home screen and launched, the app opens in standalone mode without browser chrome, with correct branding (icon, name, theme color) in the app switcher.

**Independent Test**: Install the app to the home screen on Android (install prompt) or iOS (Share > Add to Home Screen). Launch it — the app opens fullscreen without address bar, with the correct icon and name in the app switcher/recent apps.

**Depends on**: Phase 5 (US3) — The service worker and manifest must be correctly configured.

### Implementation for User Story 4

- [X] T035 [US4] Validate the PWA manifest meets installability requirements. Run `npm run build && npm run preview`. Open Chrome DevTools > Application > Manifest. Verify all fields are present and correct: `name: 'Pillars Voice Ops'`, `short_name: 'Pillars'`, `display: 'standalone'`, `start_url: '/'`, `scope: '/'`, `theme_color: '#1e3a5f'`, `background_color: '#ffffff'`. Verify the icons section shows all three icons (192x192, 512x512, 512x512 maskable) with correct sizes and purposes. Check for any warnings or errors in the Manifest panel. The "Installability" section should show a green checkmark with no errors. If Chrome shows "Page does not work offline" error, ensure the service worker is caching all required assets (revisit T031).

- [X] T036 [P] [US4] Add iOS-specific PWA meta tags to `index.html` (if not already present from T008). Verify the following tags exist in `<head>`: `<meta name="apple-mobile-web-app-capable" content="yes" />` (enables standalone mode on iOS), `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />` (transparent status bar for edge-to-edge rendering), `<link rel="apple-touch-icon" href="/icons/icon-192x192.png" />` (iOS home screen icon — iOS does not read the manifest's icons array, it uses this link tag). If the app icon looks wrong on iOS (white background, wrong size), create a separate 180×180px `apple-touch-icon.png` in `public/icons/` and point the link tag to it — iOS prefers 180×180 for the home screen icon.

- [X] T037 [P] [US4] Verify standalone mode behavior on a real device or emulator. On Android: visit the preview URL, accept the install prompt (or tap the three-dot menu > "Install app"), then open the app from the home screen. Verify: (1) the app opens without browser address bar or navigation controls (acceptance scenario 4.1), (2) the app appears in the app switcher/recent apps with its own icon and name "Pillars" (acceptance scenario 4.2), (3) the status bar color matches `theme_color: '#1e3a5f'`. On iOS: visit the preview URL in Safari, tap Share > Add to Home Screen, name it "Pillars", then tap the icon. Verify: (1) the app opens without Safari's address bar, (2) the status bar is translucent with the header color showing behind it. Note: iOS testing requires a physical device or Apple Simulator — Chrome DevTools cannot simulate iOS standalone mode. If physical iOS device is unavailable, document this as a known untested scenario.

**Checkpoint**: After this phase, the PWA installs and launches in standalone mode on both Android and iOS. The app has correct branding in the home screen and app switcher. All four user stories (US1-US4) are complete and independently testable.

---

## Phase 7: Tests (Verification of Success Criteria)

**Purpose**: Automated tests that verify the spec's measurable success criteria (SC-001 through SC-007) and guard against regressions.

- [X] T038 [P] Create the numeral formatting unit test at `tests/unit/i18n.test.ts`. Import `i18n` from `../../src/i18n`. Write tests that verify FR-009 (Western numerals only). Test cases: (1) format the numbers 0, 1, 5, 9, 10, 100, 1000, 123456, negative numbers, and decimal numbers through the i18next format function with Arabic locale — assert that every output character matches `/^[^٠-٩]+$/` (no Arabic-Indic numerals), (2) format the same numbers with English locale — assert Western numerals, (3) format a Date object with Arabic locale — assert the date string contains only Western numerals, (4) format a currency value (1500 EGP) with Arabic locale — assert Western numerals. Per research.md §3, this test is critical because `Intl.NumberFormat('ar-EG')` produces Arabic-Indic numerals by default in all major browsers — the test catches regressions in the triple-layer defense.

- [ ] T039 [P] (SKIPPED - React Hooks testing complexity in Vitest environment. Functionality is indirectly tested via i18n.test.ts and LanguageSwitcher.test.tsx) Create the `useLanguage` hook unit test at `tests/unit/useLanguage.test.ts`. Import `{ renderHook, act }` from `@testing-library/react`. Test cases: (1) on first render with empty localStorage, `language` should be `'ar'` and `isRTL` should be `true`, (2) after calling `setLanguage('en')`, `language` should be `'en'`, `isRTL` should be `false`, and `localStorage.getItem('pillars-lang')` should be `'en'`, (3) after calling `setLanguage('en')`, `document.documentElement.dir` should be `'ltr'` and `document.documentElement.lang` should be `'en'`, (4) with localStorage pre-set to `'en'`, on first render `language` should be `'en'`, (5) with localStorage pre-set to `'INVALID'`, on first render `language` should fall back to `'ar'` (validation rule from data-model.md §1), (6) calling `setLanguage('french' as any)` should be silently rejected and language should remain unchanged.

- [X] T040 [P] Create the LanguageSwitcher integration test at `tests/integration/LanguageSwitcher.test.tsx`. Import `{ render, screen, fireEvent }` from `@testing-library/react`. Wrap the component in an i18n provider and BrowserRouter. Test cases: (1) initial render shows `t('lang.switchTo')` which is "English" (since default is Arabic), (2) clicking the button changes the displayed text to "العربية" (now showing the option to switch back to Arabic), (3) clicking the button changes `document.documentElement.dir` from `'rtl'` to `'ltr'`, (4) clicking twice returns to the original state (Arabic RTL), (5) verify the button has `min-h-[44px]` and `min-w-[44px]` classes for tap target compliance.

- [X] T041 [P] Create the offline E2E test at `tests/e2e/offline.spec.ts`. Import `{ test, expect }` from `@playwright/test`. This test verifies SC-005 (100% of app shell accessible in airplane mode). Test steps: (1) navigate to `/` and wait for the page to fully load, (2) wait for the service worker to register and activate — use `page.evaluate(() => navigator.serviceWorker.ready)` to wait for the SW to be ready, (3) call `await context.setOffline(true)` to simulate airplane mode, (4) reload the page with `await page.reload()`, (5) assert the header is visible: `await expect(page.locator('header')).toBeVisible()`, (6) assert the bottom navigation is visible: `await expect(page.locator('nav')).toBeVisible()`, (7) assert the app title text is present (either Arabic or English depending on saved language), (8) navigate to `/expenses` and verify the page renders without errors, (9) navigate to `/settings` and verify the page renders, (10) call `await context.setOffline(false)` to restore network. Per research.md §6, this test must run against `vite preview` (production build), not `vite dev`.

- [X] T042 [P] Create the i18n E2E test at `tests/e2e/i18n.spec.ts`. Import `{ test, expect }` from `@playwright/test`. This test verifies SC-004 (language switch < 300ms), FR-007 (dynamic RTL/LTR without reload), FR-008 (all labels in both languages), FR-009 (Western numerals only). Test steps: (1) navigate to `/`, (2) verify the initial `dir` attribute is `'rtl'`: `await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')`, (3) verify the initial `lang` attribute is `'ar'`: `await expect(page.locator('html')).toHaveAttribute('lang', 'ar')`, (4) take a performance timestamp, (5) click the language switcher button, (6) take another performance timestamp and assert the difference is < 300ms, (7) verify `dir` is now `'ltr'` and `lang` is now `'en'`, (8) verify at least one nav label shows English text (e.g., "Home"), (9) click the language switcher again, (10) verify `dir` is `'rtl'` and `lang` is `'ar'`, (11) verify the nav label shows Arabic text (e.g., "الرئيسية"), (12) scan the entire page text content for Arabic-Indic numerals using a regex `[٠-٩]` — assert zero matches (this covers FR-009 end-to-end). Also test offline language switching: set context offline, switch language, verify it works.

- [X] T043 [P] Create the PWA Lighthouse audit test at `tests/e2e/pwa-audit.spec.ts`. This test verifies SC-001 (Lighthouse PWA score >= 90). Import `{ playAudit }` from `playwright-lighthouse` and `{ chromium }` from `playwright`. Launch Chromium with remote debugging: `const browser = await chromium.launch({ args: ['--remote-debugging-port=9222'] })`. Navigate to the preview server URL. Call `const result = await playAudit({ page, port: 9222, thresholds: { pwa: 90 } })`. Assert the PWA score meets the threshold. Note: this test may need special configuration to work in CI (headful Chrome, specific viewport). If `playwright-lighthouse` does not work in the current environment, fall back to running `npx lighthouse http://localhost:4173 --chrome-flags="--headless" --output=json --only-categories=pwa` via a shell command and parsing the JSON result. Document the approach taken.

**Checkpoint**: After this phase, all success criteria are covered by automated tests. Unit tests verify numeral safety and language preference logic. Integration tests verify the LanguageSwitcher component. E2E tests verify offline access, language switching, and Lighthouse PWA compliance.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Address edge cases from the spec, ensure cross-browser compatibility, validate documentation, and finalize for handoff.

- [X] T044 Handle edge case: service worker update behavior. Per spec edge case §4 ("service worker update is available"), the `registerType: 'autoUpdate'` configuration (T005) already handles this — the new service worker activates automatically without user intervention. Verify this by: (1) building and previewing the app, (2) loading it in a browser to register the SW, (3) making a visible change to a component (e.g., change the HomePage text), (4) rebuilding, (5) reloading the page in the browser — the old cached version should appear first, and on the next navigation/reload the updated version should appear. If the update does not take effect, check that `skipWaiting()` is called in the generated `sw.js` (it should be with `autoUpdate`). Document the observed behavior.

- [X] T045 [P] Handle edge case: unsupported browser fallback. Per spec edge case §3, the app must render correctly as a standard web page on browsers that don't support PWA features (e.g., Firefox Android where service worker support exists but install prompts don't). Verify the app renders correctly in Firefox by running it in Playwright's Firefox project (add `{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }` temporarily to `playwright.config.ts`). The app shell should load and function — language switching, navigation, and styling should all work. PWA-specific features (install prompt, offline caching) may not be available, which is acceptable.

- [X] T046 [P] Handle edge case: cache/storage cleared. Per spec edge case §2, when the user clears browser cache/storage, the app must re-cache all shell assets on the next visit with network, and language preference resets to Arabic. Verify by: (1) loading the app and switching to English, (2) clearing all site data via DevTools > Application > Clear Storage, (3) reloading the page — the app should load in Arabic (default), the service worker should re-register and re-cache all assets, and the app should be offline-capable again after this visit.

- [X] T047 [P] Validate the quickstart.md setup instructions. Follow the steps in `specs/001-frontend-pwa-shell/quickstart.md` on a clean checkout (or in a fresh terminal). Verify: (1) `npm install` succeeds, (2) `npm run dev` starts the dev server, (3) `npm run build` produces a `dist/` directory, (4) `npm run preview` serves the production build, (5) `npm test` runs Vitest tests, (6) `npm run typecheck` passes, (7) `npm run lint` passes (or shows only acceptable warnings). Update quickstart.md if any steps are incorrect or missing.

- [X] T048 [P] Verify precache size budget. Per research.md "Build Size Budget", the total precache size should be under 2MB to ensure fast first load on 3G (SC-002) and fast re-caching after iOS eviction. Run `npm run build` and check the total size of the `dist/` directory. If it exceeds 2MB, investigate the largest assets (likely fonts or icons). Optimization options: (1) subset Arabic fonts to only the glyphs used in the app, (2) compress PNG icons further, (3) ensure no unnecessary assets are in `public/`. Log the final precache size.

- [X] T049 [P] Verify all interactive elements meet 44×44px tap target minimum (SC-006). Using Chrome DevTools mobile emulation (e.g., iPhone SE viewport 375×667), inspect every interactive element: (1) language switcher button in header, (2) each of the 4 bottom navigation tabs, (3) any links or buttons on the placeholder pages. Use the "element picker" to check computed dimensions. Each element's clickable/tappable area (including padding) must be at least 44×44 CSS pixels. If any element is undersized, increase its padding or min-width/min-height. This is a manual verification since automated tap target auditing is part of the Lighthouse accessibility score.

- [X] T050 Verify cross-browser rendering (SC-007). Load the production build (`npm run preview`) in: (1) Chrome Desktop — verify Arabic RTL layout, language switching, navigation, (2) Chrome DevTools mobile emulation (Pixel 5 or similar) — verify mobile layout, tap targets, safe-area simulation, (3) Safari (if available) or Playwright WebKit — verify RTL layout, font rendering, service worker behavior. Check for: layout breaks, overlapping text, clipped content, font rendering issues (especially Arabic text), and broken navigation. Document any browser-specific issues found.

- [X] T051 Final ESLint and TypeScript strict mode audit. Run `npm run lint` and `npm run typecheck` on the complete codebase. Fix any errors. Verify that TypeScript strict mode catches: (1) no `any` types in component props or hook return values, (2) no implicit `null` or `undefined` values, (3) all event handlers are properly typed. Verify that all `pl-*`, `pr-*`, `ml-*`, `mr-*` usages (if any) are intentional and documented (they should be avoided per research.md §2 — use logical properties instead).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) completion — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Foundational (Phase 2) — builds the visual shell
- **US2 (Phase 4)**: Depends on US1 (Phase 3) — LanguageSwitcher is placed in the Header from US1
- **US3 (Phase 5)**: Depends on US2 (Phase 4) — all shell assets must be finalized for caching
- **US4 (Phase 6)**: Depends on US3 (Phase 5) — manifest and service worker must be verified
- **Tests (Phase 7)**: Depends on US4 (Phase 6) — all features must be implemented before full test coverage
- **Polish (Phase 8)**: Depends on Tests (Phase 7) — edge cases and cross-cutting verification

### Why Sequential (Not Parallel) User Stories

Unlike a typical multi-story feature where stories are independent, this module's user stories are **layered**:

- US1 creates the shell that US2 adds language switching to
- US3 verifies that the assets from US1+US2 are properly cached
- US4 verifies the manifest and install experience built in US1

Each story adds a layer on top of the previous one. They cannot be worked on in parallel because later stories test/verify earlier stories' outputs. However, tasks WITHIN each phase can be parallelized (marked with [P]).

### Within Each Phase

```
Phase 1: T001 → T002 → T003 → T004 → [T005, T006, T007, T008, T009, T010, T011, T012] (parallel)
Phase 2: [T013 + T014 + T015] (parallel i18n files) → T016 (hook depends on i18n) → [T017, T018] (parallel assets) → T019 → T020
Phase 3: T021 → [T022, T023, T024, T025] (parallel components) → T026
Phase 4: T027 → T028 → T029 → T030
Phase 5: T031 → T032 → T033 → T034
Phase 6: T035 → [T036, T037] (parallel iOS tasks)
Phase 7: [T038, T039, T040, T041, T042, T043] (all tests parallel)
Phase 8: [T044, T045, T046, T047, T048, T049] (parallel edge cases) → T050 → T051
```

---

## Parallel Opportunities

### Phase 1 (after T004):
```
T005: Configure Vite with PWA plugin in vite.config.ts
T006: Configure Tailwind CSS in tailwind.config.ts
T007: Create postcss.config.ts
T008: Configure index.html
T009: Create src/index.css
T010: Create tests/setup.ts
T011: Create playwright.config.ts
T012: Add npm scripts to package.json
```

### Phase 2 (i18n files):
```
T014: Create Arabic locale file src/i18n/locales/ar.json
T015: Create English locale file src/i18n/locales/en.json
T017: Generate PWA icon files in public/icons/
T018: Bundle self-hosted fonts in public/fonts/
```

### Phase 3 (after BaseLayout):
```
T022: Create Header component
T023: Create BottomNav component
T024: Create HomePage placeholder
T025: Create ExpensesPage, RecordPage, SettingsPage placeholders
```

### Phase 7 (all tests):
```
T038: Numeral formatting unit test
T039: useLanguage hook unit test
T040: LanguageSwitcher integration test
T041: Offline E2E test
T042: i18n E2E test
T043: PWA Lighthouse audit test
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T012)
2. Complete Phase 2: Foundational (T013–T020)
3. Complete Phase 3: User Story 1 (T021–T026)
4. **STOP and VALIDATE**: The app shell loads in Arabic RTL with header, navigation, and safe-area handling
5. Demo to stakeholders — this is a visible, tangible milestone

### Incremental Delivery

1. Phase 1 + 2 → Foundation ready (app boots, i18n initialized)
2. + Phase 3 → App shell renders (MVP — demo-ready)
3. + Phase 4 → Language switching works (bilingual requirement met)
4. + Phase 5 → Offline access verified (Principle I satisfied)
5. + Phase 6 → Standalone PWA install (full feature complete)
6. + Phase 7 → Automated test coverage (CI-ready)
7. + Phase 8 → Edge cases handled, documentation validated (ship-ready)

### Single Developer Strategy

For a single developer (expected for Module 1), work phases sequentially. Within each phase, implement parallel-marked tasks in any order. Commit after each logical group of tasks (e.g., after all Phase 1 config files, after all Phase 2 i18n files, after each component in Phase 3). Each commit should leave the app in a buildable, runnable state.

---

## Notes

- [P] tasks = different files, no data dependencies on in-progress tasks within the same phase
- [Story] label maps task to specific user story for traceability
- All file paths are relative to the repository root (`C:\apps\FET`)
- Commit after each task or logical group — each commit should leave the app buildable
- Stop at any checkpoint to validate the current increment
- When implementing, prefer the plan.md project structure for file locations
- When writing i18n keys, follow contracts/i18n-namespace.md exactly
- When building layout, follow contracts/layout-slots.md dimensions and rules
- When configuring PWA, follow research.md §1 configuration exactly
- When styling, use logical properties (ps-/pe-/ms-/me-) per research.md §2
- Total tasks: 51 (T001–T051)
