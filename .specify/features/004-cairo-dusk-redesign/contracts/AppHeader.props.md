# Contract — `AppHeader`

**File**: `src/components/ui/AppHeader.tsx`

Sticky top bar for the employee app. Replaces inline headers in pages during Phase 3.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `ReactNode` | — | Centered (or inline-start in admin variant). |
| `back` | `{ to?: string; onClick?: () => void; label?: string } \| boolean` | `false` | When set, renders a logical inline-start back button. `label` overrides default i18n key consumed by parent. |
| `actions` | `ReactNode` | — | Logical inline-end actions. |
| `transparent` | `boolean` | `false` | If true, no background — used for hero/onboarding screens. |
| `safeAreaTop` | `boolean` | `true` | Adds `pt-[env(safe-area-inset-top)]`. |

## Visual

- Default: `bg-surface-container`, 1 px bottom `outline-variant` border.
- Height: 56 px (excluding safe-area inset).
- Title `text-headline-md`.

## Accessibility

- Renders a `<header>` landmark.
- Back button has `aria-label`.
