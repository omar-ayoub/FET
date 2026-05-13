# Contract — `Button`

**File**: `src/components/ui/Button.tsx`
**Class hooks**: `.btn`, `.btn-primary | .btn-secondary | .btn-ghost | .btn-danger`, `.btn-sm | .btn-icon`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | `'primary'` | Primary = ember solid + obsidian text. Secondary = transparent + 2 px outline. Ghost = text only. Danger = `error-container` bg + `on-error-container` text. |
| `size` | `'md' \| 'sm' \| 'icon'` | `'md'` | `md` = 48 px height. `sm` = 40 px (only for ghost / low-priority). `icon` = 48 × 48 square. |
| `as` | `'button' \| 'a' \| React.ComponentType` | `'button'` | Polymorphic; supports React Router `Link`. |
| `loading` | `boolean` | `false` | Shows spinner, disables clicks, preserves width. |
| `disabled` | `boolean` | `false` | `aria-disabled` + opacity 50 %. |
| `iconStart` | `ReactNode` | — | Renders at logical inline-start. |
| `iconEnd` | `ReactNode` | — | Renders at logical inline-end. |
| `fullWidth` | `boolean` | `false` | `w-full`. |
| `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | Pass-through. |

All other native `<button>` / `<a>` props are forwarded.

## Accessibility

- Always renders a focusable element with `:focus-visible` ring (`.focus-ring`).
- `loading` sets `aria-busy="true"` and disables click.
- `disabled` sets `aria-disabled="true"` and `tabIndex={-1}`.
- Icon-only variant requires `aria-label`.

## RTL safety

- No `pl-*`/`pr-*`. Padding via `ps-*`/`pe-*`.
- `iconStart`/`iconEnd` use logical inline-start/-end via flex order in LTR/RTL automatically.

## Tests

- Renders each variant with the correct class hook.
- 48 px min-height for `md` and `icon`.
- `loading` swaps content with spinner and sets `aria-busy`.
- DOM contains no `pl-`, `pr-`, `ml-`, `mr-`, `text-left`, `text-right`.
