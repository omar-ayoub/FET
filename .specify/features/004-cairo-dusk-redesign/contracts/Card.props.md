# Contract — `Card`

**File**: `src/components/ui/Card.tsx`
**Class hooks**: `.card`, `.card-accent`, `.card-sm`, `.card-lg`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `as` | `'div' \| 'article' \| 'li' \| 'button' \| 'a'` | `'div'` | Use `button`/`a` for clickable list items. |
| `accent` | `CategoryKey \| StatusKey \| 'ember' \| 'pistachio' \| undefined` | `undefined` | Renders a 4 px logical-start accent bar via `border-s-4 border-[var(--cat-color)]`. Color resolved via CSS custom property. |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Radius: `sm` 0.25 rem, `md` 0.375 rem, `lg` 0.5 rem. |
| `interactive` | `boolean` | inferred from `as` | Adds hover and `:active` color shifts when true. |
| `padding` | `'none' \| 'sm' \| 'md' \| 'lg'` | `'md'` | 0 / 8 / 16 / 24 px. |
| `surface` | `'default' \| 'low' \| 'high'` | `'default'` | Maps to `surface-container` / `-low` / `-high`. |

## Accessibility

- When `as="button"` or `as="a"`, focus-ring class applied.
- When `interactive` is true and `as="div"`, the consumer is responsible for `role` + keyboard support (typically the consumer should choose `as="button"` instead).

## RTL safety

- Accent bar uses `border-s-4` (logical start) — flips correctly in RTL.

## Tests

- Renders with and without accent.
- Accent bar uses `border-s-4`; no `border-l-4`/`border-r-4` in DOM.
- Hover styles only when `interactive`.
