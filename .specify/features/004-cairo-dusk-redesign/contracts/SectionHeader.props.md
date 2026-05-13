# Contract — `SectionHeader`

**File**: `src/components/ui/SectionHeader.tsx`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `ReactNode` | required | Renders as `text-headline-lg-mobile md:text-headline-lg`. |
| `kicker` | `ReactNode` | — | Small uppercase label-md above title. |
| `description` | `ReactNode` | — | Body-md description below title. |
| `actions` | `ReactNode` | — | Right-end logical slot for buttons / links. |
| `level` | `1 \| 2 \| 3` | `2` | Sets the heading element (`<h1>`/`<h2>`/`<h3>`). |
| `align` | `'start' \| 'center'` | `'start'` | `start` = logical inline-start (RTL-safe). |

## Accessibility

- Always renders a real heading element.
- `kicker` has `aria-hidden="true"` if it duplicates the title visually; otherwise it is read normally.
