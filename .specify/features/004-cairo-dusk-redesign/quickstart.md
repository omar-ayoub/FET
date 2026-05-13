# Quickstart — Phase 1 Foundation

**Audience**: implementer (developer or AI agent) tasked with shipping Phase 1.
**Time**: ~1 day end-to-end including tests and CI guards.

---

## Prereqs

- On `feat/004-cairo-dusk-redesign` branch.
- `npm install` clean.
- Read: `./spec.md`, `./phases/phase-1-foundation.md`, `./impl-plan.md`, `./data-model.md`, every file in `./contracts/`.

---

## Steps

### 1. Add fonts

Place these files in `public/fonts/`:

```
IBMPlexSans-latin-400.woff2
IBMPlexSans-latin-600.woff2
IBMPlexSans-latin-700.woff2
IBMPlexSans-arabic-400.woff2
IBMPlexSans-arabic-600.woff2
IBMPlexSans-arabic-700.woff2
```

(Source: download from the IBM Plex GitHub release, subset with `pyftsubset` if size matters.)

### 2. Scaffold styles

```
src/styles/
  tokens.css
  base.css
  utilities.css
  components/
    button.css
    card.css
    input.css
    chip.css
    badge.css
    surface.css
```

`src/index.css` becomes:

```css
@import "tailwindcss";

@import "./styles/tokens.css";
@import "./styles/base.css";
@import "./styles/utilities.css";
@import "./styles/components/button.css";
@import "./styles/components/card.css";
@import "./styles/components/input.css";
@import "./styles/components/chip.css";
@import "./styles/components/badge.css";
@import "./styles/components/surface.css";
```

Move every `@font-face` currently in `src/index.css` into `src/styles/base.css`. Add IBM Plex Sans `@font-face` blocks alongside Noto Sans Arabic.

### 3. Populate `tokens.css`

One `@theme` block declaring all tokens from `data-model.md`:

```css
@theme {
  --color-surface: #16130c;
  --color-surface-container-low: #1e1b14;
  /* ...all M3 surface + role tokens... */
  --color-ember: #EC5A2E;
  --color-obsidian: #161B26;
  /* ...cat-* palette... */

  --font-display: "IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif;
  --font-body: "IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif;

  --text-display: 48px;
  --text-display--line-height: 56px;
  --text-display--letter-spacing: -0.02em;
  --text-display--font-weight: 700;
  /* ...rest of type scale... */

  --radius-sm: 0.125rem;
  --radius-DEFAULT: 0.25rem;
  --radius-md: 0.375rem;
  --radius-lg: 0.5rem;
  --radius-xl: 0.75rem;
}
```

This produces utilities like `bg-surface`, `text-on-surface`, `border-outline-variant`, `text-display`, `font-display`, `rounded-lg`.

### 4. Populate component CSS

Each file declares the class hooks listed in its contract using `@apply` or raw CSS referencing tokens. Example for `button.css`:

```css
.btn {
  @apply inline-flex items-center justify-center gap-2 rounded font-body text-label-lg
         min-h-[48px] ps-4 pe-4 transition-colors;
}
.btn-primary {
  @apply bg-ember text-obsidian hover:brightness-95 active:brightness-90;
}
.btn-secondary {
  @apply border-2 border-on-surface text-on-surface bg-transparent hover:bg-surface-container;
}
.btn-ghost {
  @apply text-on-surface hover:bg-surface-container;
}
.btn-danger {
  @apply bg-error-container text-on-error-container;
}
.btn-sm { @apply min-h-[40px] ps-3 pe-3 text-label-md; }
.btn-icon { @apply min-h-[48px] min-w-[48px] ps-0 pe-0; }
```

### 5. Build primitives

Under `src/components/ui/`, implement each primitive per its contract. Skeleton:

```tsx
// Button.tsx
import { forwardRef } from 'react';
import clsx from 'clsx';

export type ButtonProps = { /* see contract */ };

export const Button = forwardRef<HTMLElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', as: Comp = 'button', ...rest }, ref
) {
  return (
    <Comp
      ref={ref as never}
      className={clsx(
        'btn',
        `btn-${variant}`,
        size === 'sm' && 'btn-sm',
        size === 'icon' && 'btn-icon',
      )}
      {...rest}
    />
  );
});
```

### 6. Tests

`src/components/ui/__tests__/Button.test.tsx` (and one per primitive):

- Render each variant; assert presence of expected class hooks.
- Assert min-height for `md` and `icon`.
- Assert rendered `outerHTML` contains no physical-direction utility (regex test).

### 7. CI guards

Add to `package.json`:

```json
"scripts": {
  "lint:rtl": "node scripts/lint-rtl.mjs",
  "lint:hex": "node scripts/lint-hex.mjs"
}
```

`scripts/lint-rtl.mjs` greps `src/` for `\bp[lr]-\d|\bm[lr]-\d|\btext-(left|right)\b`, prints offending lines, exits 0 with warning text in Phase 1 (exit 1 in Phase 6).

`scripts/lint-hex.mjs` greps for `#[0-9a-fA-F]{3,8}` excluding `src/styles/tokens.css`, `tailwind.config.*`, `**/*.test.*`, `public/`.

Wire both into existing `lint` script:

```json
"lint": "tsc --noEmit && eslint src && npm run lint:rtl && npm run lint:hex"
```

### 8. Verify

```bash
npx tsc --noEmit            # types clean
npm run lint                # both guards run
npm run test                # primitives' unit tests pass
npx vite build              # production build green
docker compose up -d --build api  # deploy locally; visual check that existing pages are unchanged
```

### 9. Open PR

Title: `feat(ui): Cairo Dusk foundation — tokens, CSS architecture, primitives (phase 1/6)`

Description includes:

- Link to `phases/phase-1-foundation.md`.
- Screenshots showing existing pages unchanged.
- A small storybook-like screenshot grid of the 8 primitive variants.
- Lint output proving `lint:rtl` and `lint:hex` are clean (or only existing legacy violations as warnings).

---

## Done when

All acceptance items in `phases/phase-1-foundation.md` are checked.
