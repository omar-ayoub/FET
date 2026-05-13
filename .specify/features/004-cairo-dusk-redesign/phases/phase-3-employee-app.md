# Phase 3 — Employee App Shell + Main Pages

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: Phase 1
**Blocks**: Phase 4

---

## Goal

Apply Cairo Dusk to the employee app shell (top bar + bottom nav) and the five authenticated main pages. **Voice recording, AI pipeline, Dexie writes, sync service, expense state machine, camera/HEIC pipeline, and React Router routes are unchanged.**

## In Scope

| File | Reference | Notes |
|------|-----------|-------|
| `src/components/ui/AppHeader.tsx` (Phase 1 primitive — adopted here) | `cairo_dusk_2,3,6` headers | Sticky `h-12`, full-width, `bg-surface`, `border-b border-outline-variant`. Three slots: `start` (logo/back), `title`, `end` (account/lang). Replaces every inline header currently scattered across pages. |
| `src/components/ui/BottomNav.tsx` (Phase 1 primitive — adopted here) | `cairo_dusk_2,3,6` bottom bar | `h-20` (80 px), `bg-surface`, `border-t outline-variant`, 4 tabs (Home / Expenses / Record / Settings). Active tab wraps the icon+label in a `bg-secondary-container text-on-secondary-container rounded-full px-4 py-1` pill. iOS safe-area inset handled via `pb-[env(safe-area-inset-bottom)]`. |
| `src/pages/HomePage.tsx` | `cairo_dusk_2` | "Today's total" hero card (Obsidian), sync-status row, recent expenses list (5 most-recent from Dexie), primary "Record" CTA. |
| `src/pages/ExpensesPage.tsx` | `cairo_dusk_6` | Date-grouped sticky-header ledger; each row is a `Card` with category accent bar, vendor name, code+method+category meta, amount, status pill. Filter + "Add expense" controls in page header. |
| `src/pages/RecordPage.tsx` | `cairo_dusk_3` | Brutalist vertical-bar waveform, ember mic disc with ripple rings, REC timer in `font-code text-display`, ember "حفظ" + outlined "إلغاء" actions. |
| `src/pages/ReviewPage.tsx` | `cairo_dusk_4` | Sticky back-arrow `AppHeader`. Field-grid for amount/category/date/notes/own-money. Receipt-image preview block. Sticky bottom action bar (cancel ghost + confirm ember). |
| `src/pages/SettingsPage.tsx` | extrapolated | Stacked setting rows in `Card`s grouped by section (Appearance, Display, Account). |

### HomePage anatomy (cairo_dusk_2)

```
AppHeader (fixed top-0, h-12)
  start: lang icon + "PILLARS | ركائز" headline-md bold
  end:   account_circle icon

main (max-w-[1440px], px-margin-mobile md:px-margin-desktop, py-lg, gap-lg)
├─ Today's Total Card     bg-obsidian border-outline-variant rounded p-lg
│  ├─ Kicker              text-label-lg uppercase tracking-widest text-on-surface-variant
│  ├─ Amount              text-display text-ember + ember-underline pseudo (4 px bar)
│  └─ Primary CTA         w-full bg-ember text-obsidian h-12, icon=mic, label = t('home.record_cta')
├─ Sync-status row        bg-surface-container border-outline-variant rounded p-md
│  ├─ Icon                cloud_sync (on-surface-variant)
│  ├─ Title               label-lg on-surface  + body-md ar subtitle on-surface-variant
│  └─ Count badge         bg-surface-container-lowest border border-pistachio text-pistachio
│                         text-headline-md px-md py-xs rounded (pistachio when 0, secondary when pending)
└─ Recent Expenses list   gap-md
   ├─ H3                  text-headline-md border-b border-outline-variant pb-sm mb-sm
   └─ Card[] (max 5)      bg-surface-container border-outline-variant rounded p-md relative
      ├─ Accent bar       absolute logical-end, w-1, full-height, bg-cat-{category}
      ├─ Title            label-lg on-surface (vendor or description)
      ├─ Code/time meta   font-code text-code text-on-surface-variant   "TRN-8921 • 10:45 AM"
      └─ Amount           text-headline-md on-surface tabular-nums
```

### ExpensesPage anatomy (cairo_dusk_6)

```
AppHeader (same as Home)
main
├─ Page header           flex flex-col md:flex-row justify-between gap-md
│  ├─ H2 + subtitle     text-headline-lg-mobile md:text-headline-lg
│  └─ Controls          [Filter ghost] [Add expense primary ember]
└─ Ledger (space-y-xl)
   └─ Section per date  relative
      ├─ Sticky header  sticky top-12 z-40 bg-surface-bright text-on-surface
      │                 px-md py-sm border-y outline-variant uppercase
      │                 label-md tracking-wider
      │                 left: date label    right: day-total in ember bold
      └─ Card[] per row bg-surface-container border-outline-variant rounded p-md
         (same layout as HomePage recent-expense Card but with extra meta:
          time • payment-method • category, plus a status pill on the right)
```

- Status pill: `bg-{token}/10 text-{token} border border-{token}/20` with a 6 px filled dot prefix.
  - `synced` → `tertiary`
  - `pending_sync` → `secondary`
  - `error` / `permanently_failed` → `error`
  - `draft` → `outline-variant` / `on-surface-variant`
- Filter chips (status) appear under the page header on mobile; on desktop they sit beside the controls.
- Empty state and loading skeletons keep their existing markup, restyled with tokens.

### RecordPage anatomy (cairo_dusk_3)

```
AppHeader (same)
main (flex-grow centered, pt-2xl pb-32)
├─ Instruction         text-headline-lg-mobile on-surface
│                       + body-md on-surface-variant subtitle
└─ Record card         w-full max-w-sm bg-surface-container-low border outline-variant rounded-lg p-xl
   ├─ Timer row        gap-sm   ● ember pulse dot   font-code text-display text-ember tabular-nums
   ├─ Waveform monitor flex items-end h-24 w-full gap-1 px-4
   │                   N vertical bars, w-2 (8 px), bg-tertiary (pistachio),
   │                   height ∝ RMS from existing audio-level hook
   ├─ Mic disc         relative 32×32 (128 px)
   │                   3 absolute ripple rings (ember 2 px borders, staggered keyframes)
   │                   center: 24×24 (96 px) bg-ember rounded-full,
   │                   icon mic filled 48 px text-obsidian
   └─ Status label     text-label-lg uppercase tracking-wider on-surface-variant
                       "جاري التسجيل..." / "اضغط للتسجيل" depending on state

action row (gap-md, mt-lg, max-w-sm)
├─ Cancel             flex-1 bg-surface border-outline-variant rounded h-12 text-on-surface
└─ Save               flex-1 bg-ember border-ember rounded h-12 text-obsidian font-bold
```

- Waveform: N=32 bars, each `w-1.5 rounded-sm bg-ember` (DESIGN.md says brutalist solid bars). Use existing `useAudioLevel` (or equivalent) hook — **do not introduce new audio sampling**. If current renderer is a smooth-curve canvas, replace it with the bar div array; the level data feed is unchanged.
- Ripple animation runs only while `recording === true`.
- Camera-capture entry point (existing button) keeps current behavior; restyle as `Button ghost iconStart="photo_camera"` aligned with main mic disc.

### ReviewPage anatomy (cairo_dusk_4)

```
AppHeader (sticky)
  start: back-arrow (navigate('/expenses'))
  title: t('review.title')

main (pt-16, px-margin-mobile, max-w-[1440px] mx-auto, pb-32)
├─ Section            mb-xl
│  ├─ Kicker          text-label-lg uppercase tracking-wider on-surface-variant
│  │                  "تفاصيل المصروف المستخرجة"
│  └─ Field grid      grid grid-cols-1 md:grid-cols-2 gap-md
│     ├─ Amount card  bg-surface-container border-outline-variant rounded p-md min-h-[120px]
│     │               + 4 px ember bar on logical-start
│     │               label-lg + display-size input (transparent bg, border-b-2 outline,
│     │               focus border-ember). dir="ltr" + tabular-nums for the numeric input.
│     ├─ Category     same surface; flex-wrap of category Chips
│     │               selected chip: bg-cat-{key}/15 border-cat-{key} text-on-surface
│     │               unselected: bg-surface-container border-outline-variant opacity-60
│     ├─ Date         calendar icon prefix; sunken date-input
│     └─ Notes        col-span-2; textarea sunken, min-h-[100px], resize-none
└─ Attachments        mb-xl
   ├─ Kicker          label-lg uppercase on-surface-variant
   └─ Receipt block   h-[200px] bg-surface-container border-outline-variant rounded
                      shows existing image preview if present;
                      "View receipt" inset button bg-surface text-on-surface border

sticky bottom action (fixed bottom-0 left-0 w-full)
└─ Confirm            w-full bg-ember text-obsidian rounded h-12 text-headline-md
                      border-obsidian; icon=check_circle filled
                      Below it (in the same fixed shell): ghost "Cancel" using `navigate(-1)`.
```

- Vendor field exists in current `ReviewForm` — keep its current autocomplete (no change to suggestion source). Style as a `Field` primitive.
- Status-labels toggle, own-money toggle: existing logic; render as `Chip` toggles.
- All form fields stay controlled by the existing `ReviewForm` state — only markup/styling moves.

### SettingsPage anatomy (extrapolated)

- `AppHeader` with title `t('settings.title')`.
- Section header components (`label-lg uppercase tracking-wider on-surface-variant`) for: Appearance / Display / Account.
- Each row is a `Card` `size="sm"` with title + helper + control on the logical-end side.
- Logout action: ember outlined button at the bottom; confirm via existing dialog.

### Visual rules for this phase

- Page outer: `bg-surface` (canvas, `#16130c`).
- Content max-width on phone: full bleed with `px-margin-mobile`. On desktop: `max-w-[1440px]` with `px-margin-desktop`.
- Section spacing: `gap-lg` (24 px) between major card groups, `p-md` (16 px) inside cards.
- Headlines: `text-headline-lg-mobile font-display` on mobile, `text-headline-lg` on `md:`.
- Currency / today's total: `text-display` with `tabular-nums` and `numberingSystem: 'latn'` — never Arabic-Indic digits.
- Status pills: see ExpensesPage anatomy above. Implemented via the Phase 4 `lib/status.ts` helper.
- Category accent bar: 4 px logical-start (`border-s-4`) with `cat-*` token. Mapping lives in Phase 4 `lib/category.ts`.

### Waveform monitor migration plan

1. Locate current RecordPage waveform renderer (smooth-curve canvas or similar).
2. Replace its inner render with a `<div className="flex items-end h-24 gap-1">` mapping the level-buffer to `<span className="w-1.5 rounded-sm bg-ember" style={{ height: \`${pct}%\` }} />`.
3. **Keep the existing level hook and buffer length** — render-only change.
4. Add a small CSS transition `transition-[height]` so bars don't strobe.

## Out of Scope

- AI prompt or extraction logic (`backend/app/prompts.py`, `routers/ai.py`).
- Sync service behavior (`src/services/syncService.ts`).
- Dexie schema or queries (`src/db/`).
- Camera/HEIC pipeline (`src/services/cameraService.ts`).
- Routing changes (`src/App.tsx`).

## Do Not Change

- Any file under `src/services/`, `src/hooks/`, `src/db/`, `src/contexts/`.
- `src/components/OnboardingOverlay.tsx` (Phase 4).
- Admin code (`src/admin/`).
- Translation keys in `src/i18n/`.

## Acceptance

- [ ] HomePage, ExpensesPage, RecordPage, ReviewPage, SettingsPage all render with Phase 1 primitives + Phase 4 helpers; no inline hex; no `pl-*`/`pr-*`/`ml-*`/`mr-*`.
- [ ] AppHeader is used by all five pages; no inline `<header>` JSX remains in page files.
- [ ] BottomNav renders 4 tabs with correct active highlight via `useLocation`.
- [ ] Recording golden path: hold → release → audio normalize → AI process → ReviewPage prefilled → confirm → expense visible on HomePage/ExpensesPage.
- [ ] Vertical-bar waveform updates in real time from the existing audio-level hook.
- [ ] Status pills show correct color per state (`draft`, `pending_sync`, `synced`, `error`/`permanently_failed`).
- [ ] Category accent bars on cards use the locked `cat-*` palette from `data-model.md` §1.4.
- [ ] iOS safe-area-bottom inset visible (BottomNav not occluded by home indicator).
- [ ] Existing frontend test suite passes; only mechanical class/hex assertions updated.
- [ ] RTL (`dir="rtl"`, `ar`) + LTR (`dir="ltr"`, `en`) walkthrough sign-off on each page.
- [ ] Lighthouse a11y ≥ 95 on `/`, `/record`, `/review`, `/expenses`, `/settings`.

## References

- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_2/code.html` — Home dashboard
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_3/code.html` — Voice record (waveform anatomy)
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_4/code.html` — Review form
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk_6/code.html` — Expenses list
- `.stitch_design/stitch_voice_field_expense_tracker/cairo_dusk/DESIGN.md` — token + voice-ops rules
