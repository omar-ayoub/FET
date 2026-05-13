# Contract — `BottomNav`

**File**: `src/components/ui/BottomNav.tsx`

Bottom tab bar for the employee app. Replaces existing inline bottom nav during Phase 3.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `Array<{ key: string; to: string; label: string; icon: ReactNode }>` | required | Tab definitions. Order respects logical reading direction. |
| `activeKey` | `string` | required | Highlighted tab key; determined by caller (e.g. from `useLocation`). |
| `as` | `React.ComponentType<{ to: string; [k: string]: unknown }>` | `'a'` | Link component — caller passes React Router `Link` to keep primitive router-agnostic. |
| `onSelect` | `(key: string) => void` | — | Optional callback alongside navigation. |

## Visual

- Height 64 px + `pb-[env(safe-area-inset-bottom)]`.
- Background `surface-container`, 1 px top `outline-variant`.
- Active tab: 2 px ember top accent strip, ember icon, `on-surface` label.
- Inactive: `on-surface-variant` icon + label.
- Each tab is a `Button as={Link}` wrapper, 48 px hit zone min.

## Accessibility

- Rendered inside `<nav aria-label="…">` (label provided via i18n in consuming layout).
- Active tab has `aria-current="page"`.
