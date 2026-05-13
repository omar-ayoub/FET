# Phase 5 — Admin Shell

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: Phase 1
**Blocks**: Phase 6

---

## Goal

Restyle the admin app frame: layout, sidebar, mobile top-app-bar, dashboard landing, and the shared admin primitives (`AdminTable`, `AdminCard`, `AdminBadge`, `AdminModal`, `AdminPageHeader`, `AdminConfirmDialog`). **Auth, routing, and data fetching are unchanged.** Individual admin pages re-skin in Phase 6.

## In Scope

| File | Reference | Notes |
|------|-----------|-------|
| `src/admin/AdminLayout.tsx` | `cairo_dusk_9` | Sidebar (sunken `surface-container-lowest` on desktop) + main content (`bg-surface`). On mobile, sidebar collapses to a slide-over drawer launched from the mobile top-bar; main content gets a fixed `h-12` top-bar instead. |
| `src/admin/AdminSidebar.tsx` | `cairo_dusk_9,10,11,12,13,14` sidebars | Fixed logical-end (`right` in RTL, `left` in LTR) `w-64` on `md+`. Vertical nav. Active item: `bg-surface-container-high` (or `bg-secondary-container` for the dashboard) + `border-s-[3px] border-ember` + ember icon + `text-on-surface` label. Inactive: `text-on-surface-variant hover:bg-surface-container-high`. Bottom: user identity row with `account_circle` icon. |
| `src/admin/AdminApp.tsx` (router) | n/a | No routing change. Verify lazy-load barrier and `AdminProtectedRoute` keep their current behavior. |
| `src/admin/AdminProtectedRoute.tsx` | n/a | No logic change; only re-skin loading/forbidden states using primitives. |
| `src/admin/components/AdminPageHeader.tsx` | `cairo_dusk_9..14` page headers | Display-size H1 + subtitle, action slot on logical-end. Optional warning/alert chip beside title. |
| `src/admin/components/AdminTable.tsx` | `cairo_dusk_10,14` tables | Header row: `bg-surface-bright` (or `bg-surface-container-high`), `text-label-lg font-bold text-on-surface`, `text-end` headers in RTL. Row separators `divide-y divide-outline-variant`. Hover: `bg-surface-container-high`. Mobile fallback (≤ 768 px): each row collapses into a `AdminCard` with key/value pairs. |
| `src/admin/components/AdminCard.tsx` | various | 1 px `border-outline-variant`, radius `lg`, `bg-surface-container`. Optional 4 px logical-start accent bar driven by an `accent` prop (token name). |
| `src/admin/components/AdminBadge.tsx` | `cairo_dusk_10..14` | Uppercase `label-md`, soft tint backgrounds. Variants: `success` (tertiary), `warning` (`#f59e0b` mapped to a token), `danger` (error), `info` (primary), `neutral` (outline-variant). |
| `src/admin/components/AdminModal.tsx` | extrapolated | Centered card, `bg-surface-container`, `border-outline-variant`, max-w-lg by default. Backdrop `bg-surface/80 backdrop-blur-sm`. |
| `src/admin/components/AdminConfirmDialog.tsx` | extrapolated | Built on `AdminModal`; primary destructive action uses outlined ember by default (red-on-red avoided) and only turns `bg-error-container text-on-error-container` on hover/focus. |
| `src/admin/pages/DashboardPage.tsx` | `cairo_dusk_9` | Bento KPI grid + live operations feed + system-health snippet. Pulls existing `/admin/usage/*`, `/admin/system/*`, `/admin/audit/*` — no new endpoints. |

### AdminLayout anatomy (cairo_dusk_9)

```
body: bg-surface text-on-surface h-screen flex flex-col md:flex-row overflow-hidden

mobile-only TopAppBar (md:hidden, fixed top-0, h-12, border-b outline-variant, bg-surface)
  start: hamburger button → opens slide-over Sidebar
  center: "PILLARS | ركائز" headline-md bold
  end: account_circle

desktop Sidebar (hidden md:flex, fixed logical-end-0 top-0 h-screen w-64)
  bg-primary-container (cairo_dusk_9) OR bg-surface (cairo_dusk_11/12/13)
  → pick bg-primary-container as the canonical anchor (matches DESIGN.md "obsidian sidebar")
  border-s outline-variant, flex flex-col p-lg
  ├─ Wordmark        text-headline-md bold "PILLARS | ركائز"
  ├─ Nav (flex-1)    1 entry per route, see active-state rules above
  └─ User footer     border-t outline-variant pt-lg, account_circle + name + role

main
  flex-1 h-full overflow-y-auto
  mt-12 md:mt-0
  md:me-[256px]            ← logical-end margin to clear sidebar
  pb-24 md:pb-lg
  p-margin-mobile md:p-margin-desktop
  bg-surface
  └─ inner wrapper: max-w-[1440px] mx-auto space-y-lg
```

> **Logical-property note**: The reference uses `right-0`, `border-l`, `mr-[256px]` because the HTML is RTL. The React component must use logical props (`end-0`, `border-s`, `me-[256px]`) so it flips correctly in LTR.

### Active nav-item recipe

```html
<a class="flex items-center gap-md px-md py-sm rounded
          bg-surface-container-high text-on-surface
          border-s-[3px] border-ember">
  <span class="material-symbols-outlined text-ember">{icon}</span>
  <span class="text-label-lg font-bold">{label}</span>
</a>
```

The "Dashboard" tab can additionally use `bg-primary-container` + `text-on-primary` for a darker emphasis (matches `cairo_dusk_9`). Pick one variant and apply it consistently across all admin pages.

### DashboardPage anatomy (cairo_dusk_9)

```
AdminPageHeader
  title: "Overview Dashboard"
  action: ember "Export Report" button (icon=download)

Bento grid (grid grid-cols-4 md:grid-cols-12 gap-md md:gap-lg)
├─ Hero metric  col-span-4 md:col-span-12  bg-primary-container border-outline-variant rounded-lg p-lg
│               + 1 px ember accent on logical-end
│               Label (label-lg on-surface-variant) + Display value (text-display text-ember)
│               + trend chip (tertiary if ↑, error if ↓)
├─ KPI tile ×3  col-span-4 md:col-span-4   bg-surface-container border-outline-variant rounded-lg p-md
│               icon top-start, status chip top-end, label-lg + headline-lg value
└─ Activity feed col-span-4 md:col-span-8  bg-surface-container border-outline-variant rounded-lg p-md h-[400px]
                 Title border-b outline-variant; scrollable list with vertical guide line + dot per item
                 Dot color = severity (tertiary/warning/error)
   + System-health snippet col-span-4 md:col-span-4 (mini gauges or status list)
```

KPI numeric values: `text-display` or `text-headline-lg`, `tabular-nums-latn`, locale `ar-u-nu-latn` (no Arabic-Indic digits).

### Visual rules

- Page max-width 1440 px on desktop; 8-col tablet; 4-col mobile (DESIGN.md §Layout).
- Gutters: `gap-md` (16 px) mobile, `gap-lg` (24 px) desktop. Page padding `p-margin-mobile` (16 px) / `p-margin-desktop` (32 px).
- Section spacing 32 px desktop, 24 px mobile (`space-y-xl` / `space-y-lg`).
- KPI tile: headline number `text-display`, label `text-label-md uppercase`.
- Tables: header `bg-surface-bright`, hover row `bg-surface-container-high`, status pills via Phase 4 `lib/status.ts`.
- Action buttons:
  - Primary admin actions → ember solid.
  - Destructive actions → **outlined ember by default**; hover/focus flips to `error-container` background. Avoid persistent red surfaces to keep the "calm authority" tone.
- Loading skeletons: `bg-surface-container-high animate-pulse` blocks.

## Out of Scope

- Any change to admin API or `adminApiClient`.
- `AdminAuthContext` (token persistence, refresh, logout).
- Adding new admin sub-pages.
- Light mode.

## Do Not Change

- `src/admin/contexts/AdminAuthContext.tsx`.
- `src/admin/services/adminApiClient.ts`.
- Any admin route path or page-level data-fetching hook.
- The lazy-load boundary that splits `AdminApp` into its own chunk.

## Acceptance

- [ ] Sidebar + topbar match `cairo_dusk_9` (anchor color, active state, user footer).
- [ ] Logical properties only — sidebar mounts on logical-end in both RTL and LTR.
- [ ] Mobile slide-over works; `Esc` closes; backdrop tap closes.
- [ ] `AdminTable` renders identically across all current consumers (Employees, Expenses, AI Usage, Glossary, Security, Corrections, Integration Keys) — those pages re-skin in Phase 6, but markup parity must hold today.
- [ ] Mobile collapse for tables works at 360 px width (each row → card).
- [ ] DashboardPage shows real data from existing endpoints.
- [ ] `AdminBadge` variants render correctly for `success/warning/danger/info/neutral`.
- [ ] No physical-direction utilities introduced (`lint:rtl` green).
- [ ] No raw hex outside tokens (`lint:hex` green).
- [ ] Existing admin tests pass.
- [ ] Lighthouse a11y ≥ 95 on `/admin`.

## References

- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_9/code.html` — admin dashboard + sidebar canonical
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_10/code.html` — sidebar variant (Employees)
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_11..14/code.html` — sidebar variants in different contexts
- `data-model.md` — token catalogue
