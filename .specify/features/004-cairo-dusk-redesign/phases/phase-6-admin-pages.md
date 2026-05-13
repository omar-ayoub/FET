# Phase 6 — Admin Pages + Final Cleanup

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: Phase 5
**Blocks**: nothing (final phase)

---

## Goal

Restyle every remaining admin page using the Phase 5 shell + Phase 1 primitives + Phase 4 helpers, then finish the migration cleanup: remove legacy tokens, flip lint guards from warn → error, drop Inter fallback.

## In Scope

### Admin pages with a direct design reference

| File | Reference | Notes |
|------|-----------|-------|
| `src/admin/pages/employees/EmployeeListPage.tsx` | `cairo_dusk_10` | Page header `text-display` "إدارة الموظفين", subtitle, search field (sunken), ember "إضافة موظف" action. `AdminTable` columns: avatar+name+email, employee code, role, location, status badge, actions menu. Mobile: collapse to `AdminCard` per row. |
| `src/admin/pages/employees/EmployeeDetailPage.tsx` | extrapolated from `cairo_dusk_10` | Header with avatar + status pill, sections for Profile / Auth / Activity / Danger zone (using outlined-ember-default destructive pattern). |
| `src/admin/pages/usage/UsageDashboardPage.tsx` | `cairo_dusk_11` | Hero alert chip if cost > threshold; KPI row of 3 obsidian metric cards (calls / cost / tokens) with 4 px logical-start accent (primary / secondary-container / tertiary). Two charts: daily cost trend + per-user bar list. |
| `src/admin/pages/glossary/GlossaryPage.tsx` | `cairo_dusk_12` | Search + filter row; vendor cards grid `xl:grid-cols-2`. Each card: name + ID badge + usage stat chip, quick-add alias input, alias chips (tertiary tint with × dismiss). |
| `src/admin/pages/system/SystemPage.tsx` | `cairo_dusk_13` | Top status banner ("All Systems Operational" — tertiary), 3 gauge cards (CPU/Memory/Storage) using SVG ring chart, services-status grid (API/DB/Sync engine, etc.) each with tertiary/error indicator. |
| `src/admin/pages/security/SecurityPage.tsx` | `cairo_dusk_14` | 12-col bento header, 3 stat cards (logins / failed / config-changes) with 4 px logical-start accent (tertiary / error / warning), timeline log on logical-start col-span-8, side panel col-span-4. Filter chips above timeline. |
| `src/admin/pages/expenses/ExpenseListPage.tsx` | `cairo_dusk_6` (employee) reused | Server-side filtered table of expenses across users; same status pills + category accent bars as employee app. |
| `src/admin/pages/expenses/ExpenseDetailPage.tsx` | extrapolated | Two-column desktop / stacked mobile: media (audio player + image), structured fields, correction history table, danger-zone actions. |

### Admin pages without a direct design reference (extrapolated)

| File | Pattern | Notes |
|------|---------|-------|
| `src/admin/pages/config/ConfigPage.tsx` | `cairo_dusk_9` cards | One `AdminCard` per config category; each setting row uses `Field` primitive. Save bar at bottom (sticky on mobile, inline on desktop). |
| `src/admin/pages/corrections/CorrectionsPage.tsx` | `cairo_dusk_14` timeline | Timeline-style list of recent AI→human corrections, grouped by entity. Read-only view; existing pagination preserved. |
| `src/admin/pages/integrations/IntegrationsPage.tsx` | `cairo_dusk_10` table | `AdminTable` of API keys (name, prefix, created, last-used, status). "Create key" modal shows the secret **once** with a "Copy" button — copy semantics unchanged. |

### Visual rules common to admin pages

- Page top: `AdminPageHeader` with display-size H1, body-lg subtitle, action slot.
- Section header inside a page: `text-headline-md text-on-surface mb-md` + optional border-bottom.
- Sticky filter/search row: `sticky top-12 z-30 bg-surface/95 backdrop-blur-sm border-b border-outline-variant py-sm`.
- Empty state: centered illustration glyph (existing icon set) + body + ghost "Reset filters" action.
- Error toast / banner: `bg-error-container text-on-error-container border border-error` — no raw red on red.
- Numeric columns: `tabular-nums-latn` + `text-end`. Currency suffix from existing i18n.
- All timestamps render through the existing `formatRelativeTime` / `formatAbsoluteTime` helpers — no new date logic.

### Cleanup (must happen in this phase before merge)

1. **Remove legacy semantic aliases** that no longer have callers:
   - Audit `--color-accent-default`, `--color-accent-hover`, `--color-bg-secondary`, `--color-success-default`, `--color-success-bg`, `--color-error-default`, `--color-error-bg`, `--color-content-error`, `--color-content-tertiary` in `tokens.css`.
   - Drop each one whose grep count across `src/` is 0 after Phase 2/3 migrations.
2. **Flip lint guards** in `scripts/lint-rtl.mjs` and `scripts/lint-hex.mjs` from warn → error (exit code 1 on any violation). Update the npm `lint` script if it currently masks the exit code.
3. **Remove Inter `@font-face`** in `src/styles/base.css` once every page renders correctly with `"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif`. Verify in dev with a force-disabled-fonts run.
4. **Delete unused tokens, classes, and CSS files** identified by:
   - `vite build` size delta.
   - A manual sweep: for each class in `src/styles/components/*.css`, grep `src/` for usage; delete unused.
5. **Update `CLAUDE.md`** "Frontend Rules" section with the final Cairo Dusk token names, the `cat-*` system, and a note that `src/lib/category.ts` / `src/lib/status.ts` are the canonical mappings.
6. **Update `data-model.md` §7** lint-rule severity table from "warn in Phase 1" to "error in Phase 6".

## Out of Scope

- New admin features.
- Backend changes.
- New API endpoints.
- Light mode.

## Do Not Change

- Any admin endpoint or response shape.
- Any role/permission logic in `AdminAuthContext` or `AdminProtectedRoute`.
- Audit-log retention / pagination semantics.
- The audio/image streaming endpoints used by `ExpenseDetailPage`.

## Acceptance

- [ ] Every admin page listed renders with primitives + helpers; no inline hex; no `pl-*`/`pr-*`/`ml-*`/`mr-*`/`text-left`/`text-right`.
- [ ] `lint:rtl` and `lint:hex` both run with **error** severity in CI and pass.
- [ ] Zero raw hex outside `src/styles/tokens.css` (grep audit).
- [ ] Zero physical-direction utilities anywhere in `src/` (grep audit).
- [ ] Inter `@font-face` removed from `src/styles/base.css`; `--font-sans` fallback chain updated; no rendering regression.
- [ ] Frontend bundle size delta tracked in PR description (expect modest reduction from CSS cleanup).
- [ ] Backend test suite passes (no backend changes touched it).
- [ ] Frontend test suite passes.
- [ ] Smoke tests against production pass after deploy.
- [ ] Lighthouse a11y ≥ 95 on `/admin`, `/admin/employees`, `/admin/usage`, `/admin/glossary`, `/admin/system`, `/admin/security`.
- [ ] `CLAUDE.md` and `data-model.md` §7 updated.
- [ ] Manual RTL + LTR walkthrough sign-off on every admin page.

## References

- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_10/code.html` — Employees
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_11/code.html` — AI Usage
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_12/code.html` — Glossary
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_13/code.html` — System Health
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_14/code.html` — Security / Audit log
- `data-model.md` §7 — token validation rules
- `phases/phase-5-admin-shell.md` — primitive contracts consumed here
