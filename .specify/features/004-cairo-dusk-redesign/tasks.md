# Tasks — 004 Cairo Dusk Redesign (Phase 1: Foundation)

**Feature**: 004 Cairo Dusk Frontend Redesign
**Phase**: 1 of 6 — Tokens, CSS Architecture, Shared Primitives
**Branch**: `feat/004-cairo-dusk-redesign`
**Plan**: `./impl-plan.md`
**Spec**: `./phases/phase-1-foundation.md`
**Generated**: 2026-05-11

---

## Summary

| Phase | Story / Scope | Tasks |
|-------|---------------|-------|
| Phase 1 — Setup | Fonts | 2 |
| Phase 2 — Foundational | CSS architecture + token layer | 5 |
| Phase 3 — US1 | Component CSS class hooks | 6 |
| Phase 4 — US2 | Primitive React components | 9 |
| Phase 5 — US3 | Unit tests for primitives | 8 |
| Phase 6 — US4 | CI lint guards | 3 |
| Polish | Build verification | 2 |
| **Total** | | **35** |

---

## User Story Map

| Story | Description | Source |
|-------|-------------|--------|
| US1 | Component CSS class hooks exist in `src/styles/components/` with token-only values | `phases/phase-1-foundation.md` §1 |
| US2 | 8 primitive React components in `src/components/ui/` with correct prop types, RTL-safe, barrel-exported | `phases/phase-1-foundation.md` §4 + contracts/ |
| US3 | Unit tests for each primitive; every variant covered; RTL-safety asserted | `impl-plan.md` step 7 |
| US4 | `lint:rtl` and `lint:hex` scripts wired into npm lint chain (warn in Phase 1) | `phases/phase-1-foundation.md` §5 |

---

## Dependencies

```
Phase 1 (fonts) → Phase 2 (tokens/CSS arch) → Phase 3 US1 (component CSS) → Phase 4 US2 (primitives) → Phase 5 US3 (tests)
Phase 2 → Phase 6 US4 (lint scripts) — can run parallel to Phase 3+
Phase 4 → Polish
```

---

## Phase 1 — Setup: Self-hosted Fonts

**Goal**: IBM Plex Sans woff2 files present in `public/fonts/`; `base.css` declares `@font-face` blocks so the app never fetches fonts from a CDN.

**Independent test criteria**: Network tab in dev shows font requests served from `/fonts/`, not `fonts.googleapis.com`.

- [X] T001 Verify the 6 IBM Plex Sans woff2 files exist in `public/fonts/` (IBMPlexSans-latin-400/600/700.woff2, IBMPlexSans-arabic-400/600/700.woff2) — they appear as untracked in git; confirm each file is non-zero bytes before proceeding
- [X] T002 Write IBM Plex Sans `@font-face` blocks in `src/styles/base.css` for all 6 files — latin subset (`unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD`) and arabic subset (`unicode-range: U+0600-06FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE80-FEFC`); use `font-display: swap`; weight values matching 400/600/700 per file

---

## Phase 2 — Foundational: CSS Architecture + Token Layer

**Goal**: `src/styles/` scaffolded; `src/index.css` is import-only; `tokens.css` registers the full Cairo Dusk palette as a Tailwind 4 `@theme` block; `base.css`, `utilities.css` populated; build stays green.

**Independent test criteria**: `npx vite build` succeeds; `bg-surface`, `text-on-surface`, `border-outline-variant`, `text-headline-md`, `font-display` resolve correctly; existing pages render unchanged.

- [X] T003 Create `src/styles/` directory with empty placeholder files: `tokens.css`, `base.css`, `utilities.css`, and `src/styles/components/` directory (can use a `.gitkeep` inside components/ until component files are written in US1)
- [X] T004 Refactor `src/index.css`: remove all `@font-face`, reset, and utility blocks from it; replace with `@import "tailwindcss"` followed by `@import "./styles/tokens.css"`, `@import "./styles/base.css"`, `@import "./styles/utilities.css"`, `@import "./styles/components/button.css"`, `@import "./styles/components/card.css"`, `@import "./styles/components/input.css"`, `@import "./styles/components/chip.css"`, `@import "./styles/components/badge.css"`, `@import "./styles/components/surface.css"` — the existing `@font-face` and reset rules move to `base.css` (T006)
- [X] T005 Populate `src/styles/tokens.css` with a single `@theme { }` block containing all tokens from `data-model.md`: M3 surface palette (§1.1), role palettes (§1.2), brand accents ember/obsidian/linen/pistachio (§1.3), category palette cat-food through cat-other (§1.4), `--font-display` and `--font-body` (IBM Plex Sans, Noto Sans Arabic, system-ui fallback chain), full type-scale tokens from §2 (display through code, including `--line-height` and `--letter-spacing` per token), radius tokens `--radius-sm` through `--radius-full` from §3 — zero raw hex values outside this file
- [X] T006 Populate `src/styles/base.css`: move Noto Sans Arabic and Inter `@font-face` blocks here from old `src/index.css`; add IBM Plex Sans `@font-face` blocks (from T002); add base reset: `html { font-family: var(--font-body); background-color: var(--color-surface); color: var(--color-on-surface); }` and `body { min-height: 100svh; }` and `*, *::before, *::after { box-sizing: border-box; }`; keep any `[dir="rtl"]` rules already in place
- [X] T007 Populate `src/styles/utilities.css`: define `.focus-ring` (2 px ember outline, 2 px offset, only on `:focus-visible`), `.sr-only` (standard visually-hidden clip pattern), `.tabular-nums-latn` (`font-variant-numeric: tabular-nums; unicode-bidi: isolate;`), `.touch-target` (`min-width: 48px; min-height: 48px; display: inline-flex; align-items: center; justify-content: center;`)

---

## Phase 3 — US1: Component CSS Class Hooks

**Goal**: All 6 component CSS files exist in `src/styles/components/`; each defines base + variant classes that reference token CSS variables only (no inline hex); existing pages are visually unchanged because no legacy classes are touched.

**Independent test criteria**: `npx vite build` clean; `grep -r '#[0-9a-fA-F]' src/styles/components/` returns zero hits.

- [X] T008 [P] [US1] Create `src/styles/components/button.css` with classes: `.btn` (inline-flex items-center justify-center gap-2 rounded font-body text-label-lg min-h-[48px] ps-4 pe-4 transition-colors cursor-pointer), `.btn-primary` (bg-ember text-obsidian hover:brightness-95 active:brightness-90), `.btn-secondary` (border-2 border-on-surface text-on-surface bg-transparent hover:bg-surface-container), `.btn-ghost` (text-on-surface hover:bg-surface-container), `.btn-danger` (bg-error-container text-on-error-container), `.btn-sm` (min-h-[40px] ps-3 pe-3 text-label-md), `.btn-icon` (min-h-[48px] min-w-[48px] ps-0 pe-0 rounded) — all padding via `ps-*`/`pe-*` only
- [X] T009 [P] [US1] Create `src/styles/components/card.css` with classes: `.card` (bg-surface-container border border-outline-variant rounded-lg overflow-hidden), `.card-sm` (rounded), `.card-lg` (rounded-xl), `.card-accent` (border-s-4; accent color applied via `border-color: var(--card-accent-color, var(--color-outline-variant))` so consuming components set `--card-accent-color` as an inline CSS variable)
- [X] T010 [P] [US1] Create `src/styles/components/input.css` with classes: `.field` (flex flex-col gap-1), `.field-label` (text-label-lg font-semibold uppercase tracking-wider text-on-surface-variant), `.field-input` (bg-surface-container-low border border-outline-variant rounded ps-3 pe-3 py-3 text-body-md text-on-surface outline-none transition-colors; add `:focus-within { border-width: 2px; border-color: var(--color-ember); }`), `.field-helper` (text-label-md text-on-surface-variant), `.field-error` (text-label-md text-error)
- [X] T011 [P] [US1] Create `src/styles/components/chip.css` with classes: `.chip` (inline-flex items-center rounded-xl px-3 py-1 text-label-md gap-1 font-medium), `.chip-status` (background-color set via `color-mix(in srgb, var(--chip-color, var(--color-outline)) 12%, transparent); color: var(--chip-color, var(--color-on-surface));`), `.chip-category` (same pattern as chip-status), `.chip-solid` (bg-ember text-obsidian)
- [X] T012 [P] [US1] Create `src/styles/components/badge.css` with classes: `.badge` (inline-flex items-center rounded text-label-md uppercase tracking-widest px-2 py-0.5 font-semibold), `.badge-solid` (bg-surface-container-high text-on-surface-variant), `.badge-outline` (border border-outline-variant text-on-surface-variant)
- [X] T013 [P] [US1] Create `src/styles/components/surface.css` with classes: `.surface-canvas` (bg-surface), `.surface-sunken` (bg-surface-container-low), `.surface-raised` (bg-surface-container border border-outline-variant)

---

## Phase 4 — US2: Primitive React Components

**Goal**: 8 primitive components in `src/components/ui/`; TypeScript strict; no app-specific imports (no router, no Dexie, no contexts, no i18n); RTL-safe (logical properties only); barrel-exported.

**Independent test criteria**: `npx tsc --noEmit` reports zero errors in `src/components/ui/`; each primitive can be imported and instantiated without errors.

- [X] T014 [US2] Create `src/components/ui/Button.tsx`: `forwardRef` polymorphic component accepting `variant` (`'primary'|'secondary'|'ghost'|'danger'`, default `'primary'`), `size` (`'md'|'sm'|'icon'`, default `'md'`), `as` (default `'button'`), `loading` (boolean — shows inline spinner SVG, sets `aria-busy="true"`), `disabled` (boolean — sets `aria-disabled="true"` and `tabIndex={-1}`), `iconStart`/`iconEnd` (ReactNode), `fullWidth` (boolean — adds `w-full`), `type` pass-through; composes className as `clsx('btn', 'btn-'+variant, size==='sm'&&'btn-sm', size==='icon'&&'btn-icon', fullWidth&&'w-full')`; appends `.focus-ring`; forwards all other props; import `clsx` (already a dep)
- [X] T015 [P] [US2] Create `src/components/ui/Card.tsx`: accepts `accent` (string — CategoryKey like `'food'`, `'transport'`, etc.), `size` (`'sm'|'md'|'lg'`, default `'md'`), `as` (default `'div'`), `className`, `children`; when `accent` provided renders `.card .card-accent` and sets `style={{ '--card-accent-color': `var(--color-cat-${accent})` }}`; composes className with size variant `.card-sm`/`.card-lg`; no hex in JSX
- [X] T016 [P] [US2] Create `src/components/ui/Field.tsx`: accepts `label` (string), `helperText` (string), `error` (string), `id` (string, required), `required` (boolean), `children` (the input element rendered inside the field); renders `.field` wrapper with `.field-label` above, children in middle, `.field-helper` or `.field-error` below; passes `htmlFor={id}` on label; sets `aria-describedby` linking to helper/error `id`
- [X] T017 [P] [US2] Create `src/components/ui/Chip.tsx`: accepts `variant` (`'status'|'category'|'solid'`, default `'solid'`), `color` (CSS color string — passed as `--chip-color`), `children`; renders `<span className={clsx('chip', 'chip-'+variant)} style={color ? {'--chip-color': color} : undefined}>`
- [X] T018 [P] [US2] Create `src/components/ui/Badge.tsx`: accepts `variant` (`'solid'|'outline'`, default `'solid'`), `children`; renders `<span className={clsx('badge', 'badge-'+variant)}>`
- [X] T019 [P] [US2] Create `src/components/ui/SectionHeader.tsx`: accepts `title` (string), `kicker` (string, optional), `as` (heading level, default `'h2'`); renders `<header>` with optional kicker as `<p className="text-label-md uppercase tracking-wider text-on-surface-variant">` and title as `<h2 className="text-headline-lg-mobile md:text-headline-lg font-display font-semibold text-on-surface">`
- [X] T020 [P] [US2] Create `src/components/ui/AppHeader.tsx`: accepts `title` (ReactNode), `actionsStart` (ReactNode), `actionsEnd` (ReactNode), `className`; renders `<header className="sticky top-0 z-10 flex items-center bg-surface-container border-b border-outline-variant h-14 ps-4 pe-4 gap-2">` with actionsStart at inline-start, title as flex-1 centered text-headline-md, actionsEnd at inline-end; no router imports
- [X] T021 [P] [US2] Create `src/components/ui/BottomNav.tsx`: accepts `items` (array of `{ key: string; label: string; icon: ReactNode; href: string }`), `activeKey` (string), `as` (link component, default `'a'`); renders `<nav className="fixed bottom-0 inset-x-0 bg-surface-container-low border-t border-outline-variant h-16 pb-[env(safe-area-inset-bottom)] flex">` with each item as a `.touch-target` flex-col link; active item uses `text-ember`, inactive uses `text-on-surface-variant`; `aria-current="page"` on active
- [X] T022 [US2] Create `src/components/ui/index.ts` barrel: `export { Button } from './Button'; export { Card } from './Card'; export { Field } from './Field'; export { Chip } from './Chip'; export { Badge } from './Badge'; export { SectionHeader } from './SectionHeader'; export { AppHeader } from './AppHeader'; export { BottomNav } from './BottomNav';` — also re-export prop types for each

---

## Phase 5 — US3: Unit Tests for Primitives

**Goal**: One test file per primitive under `src/components/ui/__tests__/`; every variant renders without error; RTL-safety (no physical props in outerHTML); touch-target minimum size asserted.

**Independent test criteria**: `npm run test` green; zero skipped tests in the primitives suite.

- [X] T023 [P] [US3] Create `src/components/ui/__tests__/Button.test.tsx`: render each of 4 variants (`primary`, `secondary`, `ghost`, `danger`) with RTL; assert each has class `btn-{variant}`; render `size="icon"` and assert `btn-icon` class present; render `loading={true}` and assert `aria-busy="true"`; render `disabled={true}` and assert `aria-disabled="true"`; assert `outerHTML` of each rendered element does not match `/\b(pl|pr|ml|mr)-/`
- [X] T024 [P] [US3] Create `src/components/ui/__tests__/Card.test.tsx`: render without accent prop, assert `.card` class; render with `accent="food"`, assert `.card-accent` class and `style` contains `--card-accent-color`; assert `outerHTML` has no physical-direction classes
- [X] T025 [P] [US3] Create `src/components/ui/__tests__/Field.test.tsx`: render with `id`, `label`, `helperText` — assert label element has text, `htmlFor` matches id; render with `error` prop — assert `.field-error` element appears and `helperText` element is absent; assert `outerHTML` has no physical-direction classes
- [X] T026 [P] [US3] Create `src/components/ui/__tests__/Chip.test.tsx`: render `variant="status"` with `color="#89d7a8"` — assert `.chip-status` class and `--chip-color` style; render `variant="solid"` — assert `.chip-solid` class, no `--chip-color` needed; assert `outerHTML` has no physical-direction classes
- [X] T027 [P] [US3] Create `src/components/ui/__tests__/Badge.test.tsx`: render `variant="solid"` and `variant="outline"`; assert correct class each; assert `outerHTML` has no physical-direction classes
- [X] T028 [P] [US3] Create `src/components/ui/__tests__/SectionHeader.test.tsx`: render with `title="Test"` only — assert `h2` element with text "Test" present; render with `kicker="kicker text"` — assert kicker `p` element present; assert `outerHTML` has no physical-direction classes
- [X] T029 [P] [US3] Create `src/components/ui/__tests__/AppHeader.test.tsx`: render with `title="Page"` and `actionsEnd={<button>X</button>}`; assert title text rendered; assert sticky header `h-14` class present; assert `outerHTML` has no physical-direction classes
- [X] T030 [P] [US3] Create `src/components/ui/__tests__/BottomNav.test.tsx`: render with 3 items, `activeKey` matching first item; assert first item has `text-ember` (or `aria-current="page"`); assert each item wrapper has `.touch-target` class; assert `outerHTML` has no physical-direction classes

---

## Phase 6 — US4: CI Lint Guards

**Goal**: Two Node ESM scripts in `scripts/` enforce the no-physical-properties and no-inline-hex rules; wired into `npm run lint`; exit 0 with warnings in Phase 1 (non-blocking).

**Independent test criteria**: `npm run lint:rtl` and `npm run lint:hex` run without syntax errors; both exit 0 even when legacy violations exist.

- [X] T031 [US4] Create `scripts/lint-rtl.mjs`: Node ESM script using `node:fs`/`node:path`/`node:glob` (or manual `readdirSync` recursion) to glob `src/**/*.{tsx,ts,css}` excluding `*.test.*`, `*.spec.*`, `node_modules`; test each file's content against `/\b(pl|pr|ml|mr)-\d|\btext-(left|right)\b/g`; for each hit print `[WARN] <file>:<line>: <matched text>`; after processing print summary `lint:rtl — N violation(s) found (warning only in Phase 1)`; exit with code 0
- [X] T032 [US4] Create `scripts/lint-hex.mjs`: same glob pattern excluding additionally `src/styles/tokens.css`, `tailwind.config.*`, `public/`; test each file's content against `/#[0-9a-fA-F]{3,8}\b/g`; print violations with file+line; print summary `lint:hex — N violation(s) found (warning only in Phase 1)`; exit 0
- [X] T033 [US4] Update `package.json` scripts section: add `"lint:rtl": "node scripts/lint-rtl.mjs"` and `"lint:hex": "node scripts/lint-hex.mjs"`; extend the existing `"lint"` script to append `&& npm run lint:rtl && npm run lint:hex` after the current eslint call (read current `package.json` first to preserve exact existing script value)

---

## Polish — Build Verification

- [X] T034 Run `npx tsc --noEmit` from repo root; fix any TypeScript errors introduced in `src/components/ui/` (e.g. missing type exports, incorrect prop types, implicit `any`) — do not modify any pre-existing files outside `src/components/ui/` and `src/styles/` to fix errors
- [X] T035 Run `npx vite build`; confirm build exits 0; do a quick visual spot-check that `LoginPage` and `HomePage` render without layout breakage by starting `npm run dev` and comparing against the pre-phase appearance — if any regression is found, trace it to the `src/index.css` import changes and fix without touching page components

---

## Parallel Execution Guide

| Phase | Parallel group | Tasks |
|-------|----------------|-------|
| Phase 3 (US1) | All 6 CSS files — different files, no deps | T008–T013 |
| Phase 4 (US2) | T014 first (Button, establishes pattern); then T015–T021 parallel | T015, T016, T017, T018, T019, T020, T021 |
| Phase 5 (US3) | All 8 test files | T023–T030 |
| Phase 6 (US4) | T031 and T032 | T031, T032 |

**Must be sequential:**
- T005 before T008–T013 (component CSS references tokens)
- T008–T013 before T014–T021 (primitives compose CSS class hooks)
- T014–T021 before T023–T030 (tests import components)

---

## Do Not Change (this phase)

- Any file under `backend/`
- Any file under `src/services/`, `src/db/`, `src/hooks/`, `src/contexts/`
- Any translation key in `src/i18n/`
- Any existing page component or route
- Any test under `backend/tests/`
