# Data Model — Phase 1 Foundation (Token Catalogue)

**Feature**: 004 Cairo Dusk Redesign
**Phase**: 1
**Note**: Phase 1 introduces no persistent data. The "data model" here is the **design-token catalogue** that becomes the single source of truth for color, type, spacing, radii, and elevation across the app.

All values are taken from `cairo_dusk/DESIGN.md` and the existing constitution rules.

---

## 1. Color tokens

### 1.1 M3 surface palette (dark theme — Cairo Dusk)

| Token | Hex |
|-------|-----|
| `surface` / `background` | `#16130c` |
| `surface-dim` | `#16130c` |
| `surface-bright` | `#3d3930` |
| `surface-container-lowest` | `#110e07` |
| `surface-container-low` | `#1e1b14` |
| `surface-container` | `#221f17` |
| `surface-container-high` | `#2d2a21` |
| `surface-container-highest` | `#38342c` |
| `on-surface` / `on-background` | `#e9e2d5` |
| `on-surface-variant` | `#c6c6cc` |
| `inverse-surface` | `#e9e2d5` |
| `inverse-on-surface` | `#343027` |
| `outline` | `#909096` |
| `outline-variant` | `#45474c` |
| `surface-tint` | `#c2c6d5` |
| `surface-variant` | `#38342c` |

### 1.2 M3 role palettes

| Role | Token | Hex |
|------|-------|-----|
| Primary | `primary` | `#c2c6d5` |
|  | `on-primary` | `#2b303c` |
|  | `primary-container` | `#161b26` |
|  | `on-primary-container` | `#7f8391` |
|  | `inverse-primary` | `#595e6b` |
| Secondary | `secondary` | `#ffb5a0` |
|  | `on-secondary` | `#5f1500` |
|  | `secondary-container` | `#ac2d00` |
|  | `on-secondary-container` | `#ffc8b9` |
| Tertiary | `tertiary` | `#89d7a8` |
|  | `on-tertiary` | `#003920` |
|  | `tertiary-container` | `#002010` |
|  | `on-tertiary-container` | `#459268` |
| Error | `error` | `#ffb4ab` |
|  | `on-error` | `#690005` |
|  | `error-container` | `#93000a` |
|  | `on-error-container` | `#ffdad6` |
| Fixed | `primary-fixed` | `#dee2f2` |
|  | `primary-fixed-dim` | `#c2c6d5` |
|  | `on-primary-fixed` | `#171c27` |
|  | `on-primary-fixed-variant` | `#424753` |
|  | `secondary-fixed` | `#ffdbd1` |
|  | `secondary-fixed-dim` | `#ffb5a0` |
|  | `on-secondary-fixed` | `#3b0900` |
|  | `on-secondary-fixed-variant` | `#872200` |
|  | `tertiary-fixed` | `#a4f4c2` |
|  | `tertiary-fixed-dim` | `#89d7a8` |
|  | `on-tertiary-fixed` | `#002111` |
|  | `on-tertiary-fixed-variant` | `#005231` |

### 1.3 Brand accent palette

| Token | Hex | Usage |
|-------|-----|-------|
| `ember` | `#EC5A2E` | Primary CTAs, focus borders, active-tab accent |
| `obsidian` | `#161B26` | Text on Ember; admin sidebar deep anchor |
| `linen` | `#FBF8F2` | Light-mode canvas (reserved; not used in Phase 1 dark) |
| `pistachio` | `#89D7A8` | Success / synced state accents |

### 1.4 Category palette (`cat-*`)

Used for the 4 px logical-start accent bar on expense cards and for category chips. Hex values are **locked for Phase 1** (matching the reference HTMLs and DESIGN.md spirit); any aesthetic tuning is deferred to a follow-up commit post-Phase 1 merge.

| Token | Hex | Category key |
|-------|-----|--------------|
| `cat-food` | `#F59E0B` | Food & Beverage |
| `cat-transport` | `#3B82F6` | Transport |
| `cat-supplies` | `#A78BFA` | Supplies |
| `cat-venue` | `#EC4899` | Venue |
| `cat-equipment` | `#22D3EE` | Equipment |
| `cat-printing` | `#FBBF24` | Printing |
| `cat-staff` | `#34D399` | Staff |
| `cat-other` | `#9CA3AF` | Other |

Each category has a derived `cat-*-on` (text on solid bg) computed at component layer (not a separate token in Phase 1).

### 1.5 Status mapping (derived, not new tokens)

| Status | Background | Text |
|--------|------------|------|
| `draft` | `outline-variant` 10 % | `on-surface-variant` |
| `pending_sync` | `secondary` 10 % | `secondary` |
| `synced` | `tertiary` 10 % | `tertiary` |
| `error` / `permanently_failed` | `error` 10 % | `error` |

Implemented in `src/lib/status.ts` in Phase 4; consumed by `Chip` `variant="status"`.

---

## 2. Typography tokens

Family: **IBM Plex Sans** (Latin + Arabic). Mono fallback uses the same family.

| Token | Size | Weight | Line height | Letter spacing |
|-------|------|--------|-------------|----------------|
| `text-display` | 48 px | 700 | 56 px | -0.02em |
| `text-headline-lg` | 32 px | 600 | 40 px | -0.01em |
| `text-headline-lg-mobile` | 24 px | 600 | 32 px | 0 |
| `text-headline-md` | 20 px | 600 | 28 px | 0 |
| `text-body-lg` | 18 px | 400 | 28 px | 0 |
| `text-body-md` | 16 px | 400 | 24 px | 0 |
| `text-label-lg` | 14 px | 600 | 20 px | 0.02em |
| `text-label-md` | 12 px | 500 | 16 px | 0.04em |
| `text-code` | 14 px | 400 | 20 px | 0 |

Weights below 400 are **forbidden** (DESIGN.md sunlight readability + constitution P8).

---

## 3. Radius tokens

| Token | Value | Usage |
|-------|-------|-------|
| `rounded-sm` | 0.125 rem (2 px) | Tiny chips, internal markers |
| `rounded` (default) | 0.25 rem (4 px) | Buttons, inputs, small cards |
| `rounded-md` | 0.375 rem (6 px) | Mid-size containers |
| `rounded-lg` | 0.5 rem (8 px) | Primary dashboard cards |
| `rounded-xl` | 0.75 rem (12 px) | Status pills |
| `rounded-full` | 9999 px | Avatars only — never CTA buttons |

DESIGN.md rule: **No full-circle pill buttons.** `rounded-full` is reserved for avatars and the central record-button disc.

---

## 4. Spacing tokens

Base unit: **4 px**. Tailwind's default scale is preserved; named aliases:

| Token | Value |
|-------|-------|
| `xs` | 4 px |
| `sm` | 8 px |
| `md` | 16 px |
| `lg` | 24 px |
| `xl` | 32 px |
| `2xl` | 48 px |
| `gutter` | 16 px |
| `margin-mobile` | 16 px |
| `margin-desktop` | 32 px |

---

## 5. Elevation tokens

Cairo Dusk uses **tonal shifts**, not shadows. No `shadow-*` tokens in Phase 1.

| Level | Treatment |
|-------|-----------|
| 0 Canvas | `bg-surface` |
| 1 Sunken | `bg-surface-container-low` (recessed inputs, sidebars) |
| 2 Raised | `bg-surface-container` + `border border-outline-variant` |
| Active | `border-2 border-ember` (or `border-2 border-tertiary` for success focus) |

---

## 6. Component class hooks (provided by `src/styles/components/*.css`)

| Class | File | Purpose |
|-------|------|---------|
| `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.btn-sm`, `.btn-icon` | `button.css` | Button primitive |
| `.card`, `.card-accent`, `.card-sm`, `.card-lg` | `card.css` | Card primitive + accent bar |
| `.field`, `.field-input`, `.field-label`, `.field-helper`, `.field-error` | `input.css` | Field primitive |
| `.chip`, `.chip-status`, `.chip-category`, `.chip-solid` | `chip.css` | Chip primitive |
| `.badge`, `.badge-solid`, `.badge-outline` | `badge.css` | Badge primitive |
| `.surface-canvas`, `.surface-sunken`, `.surface-raised` | `surface.css` | Tonal layer helpers |
| `.focus-ring` | `utilities.css` | Reusable focus outline |
| `.tabular-nums-latn` | `utilities.css` | Forces tabular Latin numerals |
| `.touch-target` | `utilities.css` | `min-w/h: 48px` |

Component implementations consume these via `className` composition; no inline styles except for dynamic accent colors that originate from the `cat-*` token via CSS variables.

---

## 7. Token validation rules

- All hex values appear **only** in `src/styles/tokens.css` (and Tailwind config if used).
- All component CSS references token classes / CSS custom properties — no inline hex.
- Lint guard `lint:hex` enforces this (warn in Phase 1, error in Phase 6).
