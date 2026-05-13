# Phase 4 — Onboarding Overlay + Category & Status Systems

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: Phase 3
**Blocks**: nothing

---

## Goal

Restyle the 3-slide first-run onboarding overlay and **finalize the category-color and status-color systems** used across employee + admin surfaces. After this phase, every `cat-*` accent and every status pill anywhere in the app routes through the same two helpers.

## In Scope

| File | Reference | Notes |
|------|-----------|-------|
| `src/components/OnboardingOverlay.tsx` | `cairo_dusk_5,7,8` | Full-screen modal portaled to `body`. 3 slides, dot/dash pager, Skip (ghost top-end) + Next/Done (ember primary bottom). |
| `src/styles/components/category.css` (new) | DESIGN.md "Categorization" | `.cat-bar-{key}` (4 px logical-start accent) and `.chip-cat-{key}` (10 % tint bg + token text) classes. Single source of truth — every component imports tokens via these classes. |
| `src/lib/category.ts` (new) | n/a | Pure mapping: `CategoryKey → { token: string; icon: string; labelKey: string }`. Consumed by `Card`, `Chip`, and admin tables. Adds **no new data** to Dexie or backend. |
| `src/lib/status.ts` (new) | n/a | Pure mapping: `ExpenseStatus → { variant: 'draft'|'pending_sync'|'synced'|'error'; token: TokenName; labelKey: string }`. Consumed by `Chip variant="status"`. |
| `src/components/ui/Chip.tsx` (existing, Phase 1) | — | Extend `category` and `status` variants to consume the helpers above. No new prop surface. |

### Slide content (existing copy preserved verbatim)

| Slide | Reference HTML | Headline (existing key) | Body (existing key) | Illustration accent |
|-------|----------------|-------------------------|---------------------|---------------------|
| 1 — Record by voice | `cairo_dusk_5` | `onboarding.slide1.title` | `onboarding.slide1.body` | ember mic mark with 3 px obsidian stroke |
| 2 — Review & confirm | `cairo_dusk_7` | `onboarding.slide2.title` | `onboarding.slide2.body` | pistachio check + 4 px obsidian stroke |
| 3 — Works offline | `cairo_dusk_8` | `onboarding.slide3.title` | `onboarding.slide3.body` | obsidian phone + pistachio cloud-check |

> **The brutalist illustrations from the reference HTMLs are NOT shipped as raster assets.** Use the existing in-repo SVGs / icon set, tinted via `cat-*` / `ember` / `pistachio` tokens. Do not introduce CDN image URLs or new image files — offline-first rule (constitution P3).

### Layout anatomy (one canonical slide)

```
fixed inset-0 z-[60] flex flex-col bg-surface (or bg-linen if light variant later)
├─ Top bar (h-12, flex justify-between items-center px-margin-mobile)
│  ├─ start: PILLARS wordmark (text-headline-md, hidden on slide 1 if too cramped)
│  └─ end:   "تخطي" ghost button (label-lg, text-on-surface-variant hover:text-ember)
├─ main (flex-grow flex flex-col items-center justify-center px-margin-mobile)
│  ├─ Illustration block  w-full max-w-[300px] aspect-square
│  │                       3 px obsidian border, 8 px shadow-[8px_8px_0_obsidian] (brutalist stamp)
│  ├─ H1                  text-display text-on-surface (or surface if linen variant)
│  └─ Body                text-body-lg max-w-[320px] text-on-surface-variant
└─ Footer (gap-xl pb-margin-mobile w-full max-w-md mx-auto)
   ├─ Pager dots          flex justify-center gap-sm
   │                       inactive: 8×8 rounded-full bg-outline-variant border-obsidian
   │                       active:   32×8 rounded-full bg-ember border-obsidian
   └─ CTA                 w-full h-14 bg-ember text-obsidian border-2 border-obsidian
                          shadow-[4px_4px_0_obsidian] active:translate-[2px,2px] active:shadow-none
                          label-lg uppercase tracking-wide
                          last slide: t('onboarding.start_cta'), else t('onboarding.next_cta')
```

### Pager rules

- 3 indicators total; the active one is a 32×8 ember pill; the others are 8×8 outline-variant circles. All have a 1 px obsidian border (matches the reference brutalist stamp).
- Skip: top logical-end corner, `Button` `ghost` `sm`. Routes through the **existing** dismissal handler (writes the first-run flag and closes overlay).
- Next / Done: ember CTA at the bottom with the obsidian double-shadow described above. Disabled state never occurs in this flow.

### Category system (`src/lib/category.ts`)

```ts
export type CategoryKey =
  | 'food' | 'transport' | 'supplies' | 'venue'
  | 'equipment' | 'printing' | 'staff' | 'other';

export interface CategoryDef {
  token: `cat-${CategoryKey}`;   // → CSS var --color-cat-*
  icon: string;                  // Material Symbols name (existing icon font)
  labelKey: `categories.${CategoryKey}`; // existing i18n keys
}

export const CATEGORIES: Record<CategoryKey, CategoryDef> = { ... };
export function categoryFor(raw: string | undefined): CategoryDef; // falls back to 'other'
```

- The list of 8 keys is **frozen** in this phase (matches `data-model.md` §1.4 and the existing backend `ai.allowed_categories` runtime config). Any future additions are a separate spec.
- Components consume `categoryFor(expense.category).token` to compose accent bars (`border-s-4 border-cat-${key}`) and chip tints (`bg-cat-${key}/15 text-cat-${key}`).

### Status system (`src/lib/status.ts`)

```ts
export type ExpenseStatus =
  | 'draft' | 'pending_sync' | 'synced' | 'error' | 'permanently_failed';

export const STATUS_DEFS = {
  draft:               { token: 'outline-variant',  labelKey: 'status.draft' },
  pending_sync:        { token: 'secondary',        labelKey: 'status.pending' },
  synced:              { token: 'tertiary',         labelKey: 'status.synced' },
  error:               { token: 'error',            labelKey: 'status.error' },
  permanently_failed:  { token: 'error',            labelKey: 'status.failed' },
} as const;
```

- Chip rendering: `bg-{token}/10 text-{token} border border-{token}/20` plus an optional 6 px filled dot prefix using `bg-{token}`.
- Consumed by HomePage recent list, ExpensesPage rows, admin Expenses table (Phase 6), and any future place that displays a status.

### Tests

- `OnboardingOverlay.test.tsx`: existing test asserting that all 3 slides render with their copy and that "Skip" + "Next/Done" advance the pager — keep behavioral assertions, update markup-coupled ones only where required.
- New: `lib/category.test.ts` — `categoryFor('Food & Beverage') === CATEGORIES.food`; unknown keys → `other`.
- New: `lib/status.test.ts` — every `ExpenseStatus` returns a defined entry; `permanently_failed` shares the error token but a distinct `labelKey`.

## Out of Scope

- New slides, new copy, new logic.
- Changing when the overlay shows (existing first-run trigger preserved).
- BiometricEnrollPrompt (handled in Phase 2).
- Adding new category keys or status values.

## Do Not Change

- The first-run detection / persistence flag (`localStorage` key currently used).
- Translation keys in `src/i18n/`.
- Any service or hook.
- The backend `ai.allowed_categories` runtime config.

## Acceptance

- [ ] Three slides match `cairo_dusk_5/7/8` styling (3 px obsidian stamp border, ember double-shadow CTA, pill pager).
- [ ] Skip → home; Done → home; first-run flag persisted exactly as today.
- [ ] `lib/category.ts` + `lib/status.ts` are the only source of category/status → token mapping; grep confirms zero inline `cat-*` color decisions remain in components.
- [ ] No raw hex appears outside `tokens.css` after this phase (`lint:hex` green).
- [ ] No new image files added under `public/` (illustrations use existing SVG/icon set).
- [ ] RTL + LTR walkthrough sign-off; pager direction respects logical reading order.
- [ ] Lighthouse a11y ≥ 95 on the onboarding overlay.

## References

- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_5/code.html` — slide 1 (record)
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_7/code.html` — slide 2 (review)
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_8/code.html` — slide 3 (offline)
- `data-model.md` §1.4 — locked category palette
- `data-model.md` §1.5 — status mapping table
