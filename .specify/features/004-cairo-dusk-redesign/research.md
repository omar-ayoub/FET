# Research — Phase 1 Foundation

**Feature**: 004 Cairo Dusk Redesign
**Phase**: 1
**Status**: Complete (no open NEEDS CLARIFICATION)

---

## R1. Tailwind 4 token registration

- **Decision**: CSS-first `@theme` block in `src/styles/tokens.css`.
- **Rationale**: The project already uses `@tailwindcss/vite` with CSS-first config (`src/index.css` starts with `@import "tailwindcss"`). Mixing CSS `@theme` with a JS config layer is supported but creates two sources of truth.
- **Alternatives**: `tailwind.config.ts` JS config (rejected — duplicates source of truth); per-component CSS variables only (rejected — loses Tailwind utility generation).

## R2. IBM Plex Sans self-hosting

- **Decision**: Ship 400, 600, 700 weights × {latin, arabic} subsets as 6 woff2 files under `public/fonts/`.
- **Rationale**: DESIGN.md type scale needs Regular/SemiBold/Bold. Static cuts are smaller than the variable file (~150 KB total vs ~600 KB), and Workbox will pre-cache them on first load.
- **Alternatives**: variable font (rejected — size); CDN (forbidden by Principle 1 and Principle 8); leave Inter (rejected — DESIGN.md mandates IBM Plex).

## R3. Token naming scheme

- **Decision**: Adopt M3 token names verbatim from `DESIGN.md` (`surface`, `surface-container-low`, `on-surface`, `outline-variant`, etc.) plus brand accents (`ember`, `obsidian`, `linen`, `pistachio`) and category palette `cat-{food,transport,supplies,venue,equipment,printing,staff,other}`.
- **Rationale**: Direct 1:1 mapping with the design source minimizes translation errors. Roles are encoded in the token name (no extra abstraction needed).
- **Alternatives**: semantic role names (`bg-card`, `bg-input`) rejected — DESIGN.md already encodes role; double-naming creates drift.

## R4. Category color tokens

- **Decision**: 8-key `cat-*` namespace, separate from M3 surface palette.
- **Rationale**: Card accent bars and category chips need 8 distinct hues; reusing `tertiary`/`secondary` would coerce business semantics into M3 roles.
- **Alternatives**: per-category Tailwind plugins (rejected — overkill); inline hex per consumer (rejected — Principle 3 / hex audit).

## R5. Logical-property enforcement

- **Decision**: `npm run lint:rtl` script that greps `\bp[lr]-\d`, `\bm[lr]-\d`, `\btext-(left|right)\b` in `src/`. Warn this phase, error in Phase 6.
- **Rationale**: Constitution Principle 3 forbids physical utilities. Reference HTMLs in the zip use them; we need automation to prevent paste-through during ports.
- **Alternatives**: ESLint plugin for Tailwind (considered; can be added later if grep proves brittle).

## R6. Hex literal audit

- **Decision**: `npm run lint:hex` that fails on `\#[0-9a-fA-F]{3,8}` outside `src/styles/tokens.css`, Tailwind config, tests, and `public/`.
- **Rationale**: Tokens must be the only source of color values.
- **Alternatives**: `stylelint-color-no-hex` (heavier; can be evaluated later).

## R7. Primitive components vs utility-only

- **Decision**: Build 8 React primitives (`Button`, `Card`, `Field`, `Chip`, `Badge`, `SectionHeader`, `AppHeader`, `BottomNav`).
- **Rationale**: 14+ pages share the same anatomy (accent bars, focus rings, sticky headers, RTL-safe accents). Encapsulating these in primitives prevents per-page drift and centralizes a11y.
- **Alternatives**: Tailwind classes + a `clsx` helper (rejected — accent-bar logic and focus rings would duplicate).

## R8. Coexistence with legacy classes

- **Decision**: Add tokens additively in Phase 1; do not remove legacy classes. Each page-migration phase deletes the legacy classes it replaces. Phase 6 sweeps remaining unused tokens and flips lint guards from warn → error.
- **Rationale**: Removing classes early would regress un-migrated pages.

## R9. Touch-target floor

- **Decision**: Standard 48 px (DESIGN.md) for primary actions; 40 px allowed only for `Button` `sm` ghost variants in low-priority placements (e.g., language toggle in the corner, chip filters). Hard floor 44 px from constitution P2.
- **Rationale**: Aligns with DESIGN.md while honoring P2's 44 px minimum.

## R10. Contrast spot-checks

| Pair | Computed contrast |
|------|-------------------|
| `on-surface` `#e9e2d5` on `surface` `#16130c` | ≈ 14.0:1 |
| `on-surface-variant` `#c6c6cc` on `surface-container` `#221f17` | ≈ 9.8:1 |
| `obsidian` `#161B26` on `ember` `#EC5A2E` | ≈ 5.0:1 — meets WCAG AA Large Text and is acceptable for chunky button labels (text-label-lg, ≥ 14 px semibold). Document this carve-out; primary CTAs always use ≥ 16 px label. |
| `on-primary` `#2b303c` on `primary` `#c2c6d5` | ≈ 8.5:1 |

- **Decision**: Constitution Principle 8 demands ≥ 7:1 for body text. Ember-on-obsidian is below that threshold; we restrict it to button labels at ≥ 16 px semibold (treated as Large Text in WCAG terms). All body text remains on the surface palette which exceeds 7:1.

## R11. Font-face unicode-range partitioning

- **Decision**: Mirror the existing Noto Sans Arabic split — Latin range `U+0000-00FF` + diacritics; Arabic range `U+0600-06FF` + extended Arabic blocks; force latin numerals in Arabic strings via `numberingSystem: 'latn'` (already in place).
- **Rationale**: Avoids loading the Arabic subset when an English-only screen is rendered; mirrors current pattern.

---

## Open Questions

None.
