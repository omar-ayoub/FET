# Phase 1 — Foundation: Tokens, CSS Architecture, Primitives

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: nothing
**Blocks**: phases 2–6

---

## Goal

Land the Cairo Dusk design tokens and a small set of shared UI primitives so every later phase ports a page by composing them. Zero pages change in this phase.

## In Scope

### 1. CSS architecture (modular)

Create a new layered structure under `src/styles/`:

```
src/styles/
  tokens.css         # @theme block — all colors, fonts, radii, spacing
  base.css           # html/body resets, font-face, RTL/LTR base
  utilities.css     # logical-property helpers, focus-visible ring, sr-only
  components/
    button.css       # .btn, .btn-primary, .btn-secondary, .btn-ghost
    card.css         # .card, .card-accent (+ accent-bar variants)
    input.css        # .field, .field-sunken, .field-error
    chip.css         # .chip, .chip-status-*, .chip-category-*
    badge.css        # .badge, .badge-solid, .badge-outline
    surface.css     # .surface-canvas, .surface-sunken, .surface-raised
```

`src/index.css` becomes the entrypoint and only does `@import` of the above (plus the `@import "tailwindcss"` it already has). No business styling lives in `index.css` after this phase.

### 2. Tailwind theme

Update `vite.config.ts` / `@theme` block in `tokens.css` to expose Cairo Dusk tokens as Tailwind-named classes:

- Colors (M3-style): `surface`, `surface-dim`, `surface-bright`, `surface-container-{lowest,low,,high,highest}`, `on-surface`, `on-surface-variant`, `outline`, `outline-variant`, `primary`, `on-primary`, `primary-container`, `on-primary-container`, `secondary`, `on-secondary`, `secondary-container`, `on-secondary-container`, `tertiary`, `on-tertiary`, `tertiary-container`, `on-tertiary-container`, `error`, `on-error`, `error-container`, `on-error-container`, plus the `*-fixed` variants from `DESIGN.md`.
- Brand accents (functional): `--ember: #EC5A2E`, `--obsidian: #161B26`, `--linen: #FBF8F2`, `--pistachio: #89D7A8`. Exposed as `bg-ember`, `text-obsidian`, etc.
- Category accents (4 px left bars and chip colors): `cat-food`, `cat-transport`, `cat-supplies`, `cat-venue`, `cat-equipment`, `cat-printing`, `cat-staff`, `cat-other`. Hex values defined once here.
- Typography: font families `font-display`, `font-body`, `font-mono` (all IBM Plex Sans). Type scale tokens `text-display`, `text-headline-lg`, `text-headline-lg-mobile`, `text-headline-md`, `text-body-lg`, `text-body-md`, `text-label-lg`, `text-label-md`, `text-code` matching DESIGN.md.
- Radii: `rounded-sm 0.125rem`, `rounded 0.25rem` (default), `rounded-md 0.375rem`, `rounded-lg 0.5rem`, `rounded-xl 0.75rem`, `rounded-full`.
- Spacing: 4 px base unit; named tokens `xs/sm/md/lg/xl/2xl` already align with Tailwind's default — no rename, just verify.

### 3. Self-hosted IBM Plex Sans

- Add `public/fonts/IBMPlexSans-latin.woff2` and `public/fonts/IBMPlexSans-arabic.woff2` (variable or 400/600/700 cuts).
- Wire `@font-face` in `base.css` with the same `unicode-range` partitioning we already use for Noto Sans Arabic + Inter.
- Keep Noto Sans Arabic as Arabic fallback; remove Inter once IBM Plex Sans is verified across all pages (deferred to phase 6 cleanup).

### 4. Shared primitive components

Create under `src/components/ui/`:

- `Button.tsx` — variants `primary | secondary | ghost | danger`, sizes `md (48px) | sm (40px) | icon (48px square)`. Uses `.btn` classes, supports `loading`, `disabled`, `iconStart`, `iconEnd`. Default min-height 48 px.
- `Card.tsx` — props `accent?: CategoryKey | StatusKey`, renders the 4 px logical-start accent bar via `border-s-4` and a `data-accent` attribute. 1 px border via `border-outline-variant`. Radius 0.5rem (large) or 0.25rem (small) by `size` prop.
- `Field.tsx` — labelled input wrapper. Label above (label-lg uppercase optional), sunken background `bg-surface-container-low`, 2 px ember border on focus, error and helper text slots.
- `Chip.tsx` — variants `status | category | solid`. Status uses 10 % opacity background of the same color as text. Solid (Critical/Supply) uses `bg-ember text-obsidian`.
- `Badge.tsx` — small uppercase label-md tag for table headers / metadata.
- `SectionHeader.tsx` — page heading `text-headline-lg-mobile md:text-headline-lg` + optional kicker `label-md uppercase`.
- `AppHeader.tsx` — sticky top bar for the employee app (logo, page title slot, right-actions slot). Replaces the inline headers currently scattered across pages — but actual page adoption is deferred to phase 3.
- `BottomNav.tsx` — extracted from existing inline nav; keeps current 3 tabs (Home / Record / Settings or current set), uses the new tokens, 64 px tall, 48 px icon hit areas.

All primitives:

- Are pure presentational — no data fetching, no router knowledge except `Button as={Link}` polymorphism.
- Are written in TypeScript with strict prop types.
- Render the same DOM in RTL and LTR; rely on logical properties for direction.
- Have a Storybook-free smoke test in `src/components/ui/__tests__/` rendering each variant.

### 5. Migration scaffolding

- Add an ESLint rule (or a tiny CI grep) that fails on `\bp[lr]-\d` / `\bm[lr]-\d` / `text-(left|right)\b` outside `node_modules`. Land it as **warn** in this phase, **error** at end of phase 6.
- Add a grep check that fails on `#[0-9a-fA-F]{6}` appearing in any `.tsx`/`.css` outside `src/styles/tokens.css` and `tailwind.config.*`.

## Out of Scope

- Any change to existing pages, routes, hooks, services, contexts, or backend code.
- Light mode tuning.
- Removing legacy classes — they coexist with the new ones until each page migrates.

## Do Not Change

- Any file under `backend/`.
- Any file under `src/services/`, `src/db/`, `src/hooks/`, `src/contexts/`.
- Any translation key in `src/i18n/`.
- Any route or navigation flow.
- Any test under `backend/tests/` or `src/**/*.test.*` (except adding new tests for the new primitives).

## Acceptance

- [ ] `src/styles/` exists with the layered files listed above; `index.css` only imports.
- [ ] Tailwind classes `bg-surface`, `text-on-surface`, `border-outline-variant`, `text-headline-md`, `font-display` resolve correctly in a sample component.
- [ ] IBM Plex Sans loads from `/fonts/` (Network tab shows no `fonts.googleapis.com` request).
- [ ] All 7 primitives render their variants in unit tests.
- [ ] CI grep guard reports zero violations introduced by this phase.
- [ ] Existing app builds and `npx vite build` succeeds.
- [ ] Manual browser check confirms `LoginPage`, `HomePage`, and `ExpensesPage` look unchanged in both `dir="rtl"` (Arabic) and `dir="ltr"` (English) — no automated snapshot tooling required.

## References

- `cairo_dusk/DESIGN.md` — token table.
- `cairo_dusk_2/code.html`, `cairo_dusk_4/code.html` — canonical Card + Field anatomy.
- `cairo_dusk_9/code.html` — admin sidebar tokens (used here only to verify token coverage).
