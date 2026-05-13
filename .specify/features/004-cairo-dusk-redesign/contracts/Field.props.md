# Contract — `Field`

**File**: `src/components/ui/Field.tsx`
**Class hooks**: `.field`, `.field-input`, `.field-label`, `.field-helper`, `.field-error`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `id` | `string` | required | Used for `<label htmlFor>` and input `id`. |
| `label` | `ReactNode` | required | Always shown above the input in `text-label-lg`. Optionally uppercase via prop. |
| `labelUppercase` | `boolean` | `false` | Adds tracking-wide uppercase styling. |
| `helper` | `ReactNode` | — | Helper text below input. |
| `error` | `ReactNode` | — | Error text — when present, overrides helper, applies `field-error` (red border + `error` text). |
| `required` | `boolean` | `false` | Adds visual asterisk (with `aria-hidden`). |
| `prefix` | `ReactNode` | — | Logical inline-start adornment (e.g., currency symbol). |
| `suffix` | `ReactNode` | — | Logical inline-end adornment. |
| `multiline` | `boolean` | `false` | Renders `<textarea>` instead of `<input>`. |
| `as` | `'input' \| 'select' \| 'textarea'` | `'input'` | When `'select'`, renders a styled `<select>`. |

All native `<input>`/`<textarea>`/`<select>` props are forwarded to the inner element.

## Visual

- Sunken background `bg-surface-container-low`, 1 px `outline-variant` border.
- Focus: 2 px `ember` border, no shadow.
- Error: 2 px `error` border + `error` helper.
- Min height 48 px (input + textarea row).

## Accessibility

- `label` linked to control via `htmlFor`/`id`.
- `error` rendered with `role="alert"` and `aria-live="polite"`.
- `aria-invalid="true"` when `error` is set.
- `aria-describedby` wires helper / error to the control.

## RTL safety

- Prefix/suffix positioned with logical inline-start/-end.
- Asterisk uses logical positioning.
