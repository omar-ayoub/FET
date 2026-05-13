# Implementation Plan — Phase 1: Foundation (Tokens, CSS Architecture, Primitives)

**Feature**: 004 Cairo Dusk Redesign
**Phase**: 1 of 6 — Foundation
**Branch**: `feat/004-cairo-dusk-redesign` (Phase 1 lands as the first PR on this branch)
**Spec**: `./spec.md`
**Phase Spec**: `./phases/phase-1-foundation.md`
**Status**: Planned
**Created**: 2026-05-09

---

## Technical Context

| Item | Value |
|------|-------|
| Frontend stack | React 18, TypeScript strict, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`, CSS-first `@theme`) |
| i18n | react-i18next, `numberingSystem: 'latn'` |
| Offline store | Dexie.js v4 |
| PWA | vite-plugin-pwa v1 (`generateSW`, `registerType: 'autoUpdate'`) |
| Backend | unchanged this phase |
| Source design | `stitch_voice_field_expense_tracker.zip` → `cairo_dusk` (DESIGN.md + 14 reference HTMLs) |
| Target font | IBM Plex Sans (latin + arabic), self-hosted woff2 |
| Existing fonts | Noto Sans Arabic (kept as Arabic fallback), Inter (deprecated; removal deferred to Phase 6) |
| Test runner | Vitest + React Testing Library (existing) |
| Lint | ESLint (existing config) |
| Constitution version | 1.1.0 |

### NEEDS CLARIFICATION

None. Every decision needed for Phase 1 is grounded in `DESIGN.md` (token values), the constitution
(stack, RTL rules, fonts), or an explicit Phase 1 design choice recorded below.

---

## Constitution Check

| Principle | How Phase 1 complies |
|-----------|----------------------|
| P1 Offline-first | Self-hosting IBM Plex Sans woff2 in `public/fonts/`; no CDN at runtime. |
| P2 Voice-first / 44 px targets | `Button` primitive defaults to 48 px (DESIGN.md standard); `sm` size ≥ 40 px is allowed only for non-critical ghost actions. Phase-3 review required for any sub-44 px hit zone. |
| P3 Bilingual RTL | All primitives use logical properties (`ps-*`, `pe-*`, `border-s-*`, `text-start`/`text-end`). CI grep guard added (warn this phase, error in Phase 6). |
| P4 AI assistive | n/a (no AI behavior touched). |
| P5 Tech stack | No new runtime deps. New dev concept: layered CSS under `src/styles/` — still pure Tailwind 4 CSS-first. No framework swap. |
| P6 Layered architecture | Primitives are presentational only — no router, no service, no Dexie, no fetch. Located in `src/components/ui/`. |
| P7 Security | n/a (no auth surface touched). |
| P8 Sunlight-readable | Token contrast verified (`on-surface` on `surface` ≈ 14:1; `on-primary-container` on `primary-container` ≥ 7:1). Self-hosted fonts. |
| P9 Runtime config | n/a. |
| P10 Progressive AI | n/a. |

**Gates**: PASS. No constitution amendment required for Phase 1.

---

## Phase 0 — Research

Output: `./research.md` (this artifact set, in repo).

Topics resolved:

1. **Tailwind 4 token registration (CSS-first vs JS config)** — Decision: CSS-first `@theme` block in `src/styles/tokens.css`. Tailwind 4 generates utilities directly from CSS variables, which keeps tokens authoritative in CSS. JS-config alternative was rejected because the existing app already uses `@tailwindcss/vite` CSS-first and mixing both modes confuses overrides.
2. **Self-hosted IBM Plex Sans variants** — Decision: ship 400, 600, 700 weights for both Latin and Arabic subsets via `unicode-range`. Rationale: matches DESIGN.md type scale (regular body, semibold headlines, bold display); minimizes payload vs full variable file (~150 KB vs ~600 KB). Alternatives: variable font with `font-stretch: 100%` rejected for size; subsetting via fonttools deferred to a later perf pass.
3. **Token naming scheme** — Decision: adopt M3-style names verbatim from DESIGN.md (`surface`, `surface-container`, `on-surface`, `outline-variant`, etc.). Rationale: matches the exported design system 1:1 → reduces translation errors. Alternative considered (semantic names like `bg-card`, `text-body`) rejected because the design tokens already encode role.
4. **Category color tokens** — Decision: separate namespace `cat-*` (8 keys) defined in `tokens.css`, consumed by `Card` accent bar and `Chip` category variant. Rationale: keeps the M3 surface palette clean; isolates business-domain colors. Alternative (`tertiary`/`secondary` re-use) rejected because we need 8 distinct categories.
5. **Logical-property migration enforcement** — Decision: add a Node `pre-commit` (or simple `npm run lint:rtl`) script that greps for `\bp[lr]-`, `\bm[lr]-`, `text-(left|right)\b` in `src/`, exits non-zero on hit. Phase 1 sets it to **warn** in CI (informational), Phase 6 flips to **error**. Rationale: the constitution already forbids these; we need automation, not just review discipline.
6. **Hex audit** — Decision: a second grep `\#[0-9a-fA-F]{3,8}\b` excluding `src/styles/tokens.css`, `tailwind.config.*`, `**/*.test.*` (tests may assert hex), and `public/`. Phase 1 warn → Phase 6 error.
7. **Primitive surface vs Tailwind-only utility usage** — Decision: build small React primitives (`Button`, `Card`, `Field`, `Chip`, `Badge`, `SectionHeader`, `AppHeader`, `BottomNav`) instead of relying on per-page utility composition. Rationale: 14+ pages need to consume the same anatomy; primitives encapsulate accent-bar logic, focus rings, RTL safety. Alternative (only Tailwind classes, no React primitives) rejected because accent-bar composition + focus ring would duplicate across ~20 files.
8. **Coexistence with legacy classes** — Decision: do NOT delete legacy classes in Phase 1. Tokens are added additively. Page migrations in phases 2–5 each remove their own legacy classes; final sweep in Phase 6. Rationale: any deletion in Phase 1 risks regressions on un-migrated pages.

---

## Phase 1 — Design Artifacts

### Data Model

This is a UI/CSS-only phase. No persistent entities. The "data model" is the **token catalogue** captured in `data-model.md`.

### Contracts

This phase exposes **no external interface contracts** (no API, no CLI, no public library surface). The internal "contract" is the **primitive component prop API**, captured under `./contracts/`:

- `contracts/Button.props.md`
- `contracts/Card.props.md`
- `contracts/Field.props.md`
- `contracts/Chip.props.md`
- `contracts/Badge.props.md`
- `contracts/AppHeader.props.md`
- `contracts/BottomNav.props.md`
- `contracts/SectionHeader.props.md`

Each is a short markdown spec listing props, defaults, accessibility requirements, and the CSS class hooks the primitive emits.

### Quickstart

`./quickstart.md` walks an implementer through: creating the styles directory, copying tokens, wiring Tailwind 4 `@theme`, adding the font files, scaffolding each primitive, and verifying the build.

### Agent Context Update

`CLAUDE.md` does not yet describe the Cairo Dusk token names or the `src/styles/` layering. Add a short "Cairo Dusk tokens" subsection under **Frontend Rules** when this phase merges (deferred to the PR; no script available in this repo).

---

## Implementation Steps (PR-ordered)

Each step is one self-contained commit; the whole sequence is one PR. **No page is migrated in this phase.**

1. **Add fonts** — `public/fonts/IBMPlexSans-{latin,arabic}-{400,600,700}.woff2` (6 files).
2. **Create `src/styles/` skeleton** — `tokens.css`, `base.css`, `utilities.css`, and an empty `components/` dir. Wire `@import` chain in `src/index.css`. Move existing `@font-face` blocks for Noto Sans Arabic + Inter from `index.css` to `base.css`. Add IBM Plex Sans `@font-face` blocks to `base.css`.
3. **Tokens (`tokens.css`)** — Single `@theme` block declaring all colors, font families, font sizes, weights, line heights, letter spacings, radii, and spacing tokens from `DESIGN.md`. Include the `cat-*` category palette and brand accents (`ember`, `obsidian`, `linen`, `pistachio`).
4. **Utilities (`utilities.css`)** — `.focus-ring` (2 px ember outline + 2 px offset), `.sr-only`, `.tabular-nums-latn` (forces `font-variant-numeric: tabular-nums; unicode-bidi: isolate;`), `.touch-target` (min 48 px square).
5. **Component CSS** — `components/{button,card,input,chip,badge,surface}.css`. Each defines the base class + variants documented in the contracts. All values reference tokens (no inline hex).
6. **Primitive components** — `src/components/ui/{Button,Card,Field,Chip,Badge,SectionHeader,AppHeader,BottomNav}.tsx`. Each imports nothing app-specific. Strict prop types match the contracts. RTL-safe (logical props only).
7. **Unit tests** — `src/components/ui/__tests__/*.test.tsx`. One file per primitive, asserts: (a) renders each variant, (b) no `pl-*`/`pr-*`/`ml-*`/`mr-*` in rendered DOM (via `outerHTML.match`), (c) primary actions have `min-h-[48px]`.
8. **CI guards** — `package.json` scripts `lint:rtl` and `lint:hex`. Wire both into the existing `npm run lint` chain as warnings in this phase.
9. **Smoke build** — `npx vite build` succeeds; manual check that existing pages render unchanged (no visual regression — primitives unused yet).

---

## Risks & Mitigations (Phase-1 specific)

| Risk | Mitigation |
|------|------------|
| Tailwind 4 `@theme` collisions with existing utilities | Tokens added with new names; existing classes unchanged. Build error surfaces collisions immediately. |
| Font load FOUT during dev | `font-display: swap` (matches existing Noto/Inter behavior). Fonts pre-cached by Workbox after first load. |
| Bundle size growth | IBM Plex Sans 400/600/700 × 2 subsets ≈ 6 × ~25 KB = ~150 KB. Acceptable. Inter removal in Phase 6 will reclaim ~70 KB. |
| Primitive API drift across phases | Contracts under `./contracts/` are versioned; later phases must reference them, not re-derive. |

---

## Post-Design Constitution Re-Check

Re-evaluated after writing `data-model.md`, `contracts/`, and `quickstart.md`:

- P3 still satisfied: every primitive contract specifies logical-only properties.
- P5 still satisfied: no new runtime dependencies added.
- P8 still satisfied: contrast ratios for token pairs spot-checked (≥ 7:1 for body text).
- All other principles unchanged from initial check.

**Gates**: PASS post-design.

---

## Artifacts Index

- `./spec.md` — Feature spec (already exists)
- `./phases/phase-1-foundation.md` — Phase 1 spec (already exists)
- `./impl-plan.md` — *this file*
- `./research.md` — Phase-0 research output
- `./data-model.md` — Token catalogue
- `./contracts/*.props.md` — Primitive component contracts (8 files)
- `./quickstart.md` — Implementer quickstart

---

## Stop / Report

This plan covers Phase 1 only. Subsequent phases (2–6) have their own specs under `./phases/` and will receive their own `impl-plan.md` when their turn comes (out of scope here).
