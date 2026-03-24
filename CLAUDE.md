# Pillars Voice Ops — Claude Code Context

## Project Overview

Pillars Voice Ops is a bilingual (Arabic/English) Progressive Web App for field expense capture via voice input. This is Module 1 of 11: the frontend PWA shell and i18n scaffold.

## Tech Stack (Constitutional — Do Not Substitute)

- **Frontend**: React 18+ (functional components, hooks only — NO class components), Vite 6.x+, TypeScript strict mode
- **PWA**: vite-plugin-pwa v1.0+ with Workbox generateSW strategy
- **Styling**: Tailwind CSS 4.x via `@tailwindcss/vite` plugin — CSS-first config with `@theme` block, built-in logical properties (ps-*, pe-*, ms-*, me-*) — no RTL plugin, no PostCSS config needed
- **i18n**: react-i18next + i18next with `ar-u-nu-latn` locale for Western numeral enforcement
- **Testing**: Vitest (unit), Playwright (E2E/offline), playwright-lighthouse (PWA audit)

## Key Rules

<!-- speckit:auto-start — do not edit between markers -->
- All UI text must use `t()` from react-i18next — no hardcoded strings
- Use logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`) — never `pl-*`, `pr-*`, `ml-*`, `mr-*` for directional spacing
- Arabic-Indic numerals (٠-٩) must NEVER appear — use `numberingSystem: 'latn'` everywhere
- All interactive elements must be >= 44x44px tap target
- iOS safe-area insets via `env(safe-area-inset-*)` with `viewport-fit=cover`
- Language preference stored in localStorage key `pillars-lang` (values: `'ar'` or `'en'`)
- Default language is Arabic (RTL)
- Service worker uses `registerType: 'autoUpdate'` — no user prompt for updates
- Self-host all fonts (no CDN) for offline support
- Precache budget: < 2MB total
<!-- speckit:auto-end -->

## Architecture

- **Module 1 (current)**: Frontend-only, no backend, no database
- **Storage**: localStorage only (`pillars-lang` key)
- **Layout**: Three-slot BaseLayout — Header (56px) + Main (scrollable) + BottomNav (64px)
- **Routes**: `/` (Home), `/expenses` (placeholder), `/record` (placeholder), `/settings` (placeholder)

## Design Documents

- `specs/001-frontend-pwa-shell/spec.md` — Feature specification
- `specs/001-frontend-pwa-shell/plan.md` — Implementation plan
- `specs/001-frontend-pwa-shell/research.md` — Technology decisions
- `specs/001-frontend-pwa-shell/data-model.md` — Data entities
- `specs/001-frontend-pwa-shell/contracts/i18n-namespace.md` — i18n key contract
- `specs/001-frontend-pwa-shell/contracts/layout-slots.md` — Layout slot contract
- `specs/001-frontend-pwa-shell/quickstart.md` — Developer setup guide
- `.specify/memory/constitution.md` — Project constitution (v1.1.0)
