# Contract — `Chip`

**File**: `src/components/ui/Chip.tsx`
**Class hooks**: `.chip`, `.chip-status`, `.chip-category`, `.chip-solid`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `'status' \| 'category' \| 'solid' \| 'outline'` | `'status'` | Status uses 10 % opacity tint of the same color as text; Solid uses ember bg + obsidian text (Critical/Supply); Outline = transparent + 1 px outline. |
| `tone` | `StatusKey \| CategoryKey \| 'ember' \| 'tertiary' \| 'error'` | required | Drives color via CSS custom property. |
| `size` | `'sm' \| 'md'` | `'sm'` | sm = 24 px height, md = 32 px. |
| `iconStart` | `ReactNode` | — | Logical inline-start. |
| `as` | `'span' \| 'button'` | `'span'` | `'button'` for filter chips. |
| `pressed` | `boolean` | `false` | When `as="button"` — `aria-pressed` + 2 px ember border. |

## Visual

- Radius `rounded-xl` (12 px) per DESIGN.md status pill rule.
- Padding `py-1 ps-3 pe-3` (md), `py-0.5 ps-2 pe-2` (sm).
- `text-label-md` uppercase tracking.

## Accessibility

- `as="button"` requires `aria-label` if no visible text.
- `pressed` mirrors filter selection state.
