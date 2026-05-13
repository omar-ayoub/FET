# Contract — `Badge`

**File**: `src/components/ui/Badge.tsx`
**Class hooks**: `.badge`, `.badge-solid`, `.badge-outline`

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `'solid' \| 'outline'` | `'outline'` | Solid uses ember bg; outline uses 1 px `outline-variant`. |
| `tone` | `'neutral' \| 'ember' \| 'tertiary' \| 'error'` | `'neutral'` | |
| `uppercase` | `boolean` | `true` | label-md uppercase tracking. |
| `as` | `'span'` | `'span'` | Non-interactive only. |

Used for table-cell role/status indicators in admin pages and metadata tags. Smaller and quieter than `Chip`.
