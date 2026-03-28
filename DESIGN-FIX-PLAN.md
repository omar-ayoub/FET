# Pillars Voice Ops — Comprehensive Design & UX Fix Plan

> **Critique Score**: 16/40 (Nielsen heuristics) — needs fundamental redesign in key areas
> **Generated**: 2026-03-28 from `/critique` analysis
> **Scope**: ALL issues — P0 bugs, P1 UX, P2 features, P3 polish, accessibility, i18n

---

## Context

The design critique revealed critical issues across the entire frontend:
- **P0 broken color system**: `primary-*` classes used in 18+ places but never defined in Tailwind CSS 4 `@theme`
- **P0 no dark mode**: User requires both light and dark; zero implementation exists
- **P1 overloaded header**: 7 elements crammed into 56px; overflows on narrow phones
- **P1 emoji nav icons**: Unprofessional, unstyled, platform-inconsistent
- **P2 no onboarding**: Zero-tech-background users get no guidance
- **P2 slow review form**: Dropdown categories, no "own money" field, no quick-confirm
- **P3 no success feedback**: Silent redirect after confirming expense
- **40+ `px-*` violations**: Directional padding instead of logical `ps-*/pe-*` (breaks RTL)
- **9 i18n bugs**: Hardcoded English strings, locale-unaware date/currency formatting
- **Accessibility gaps**: 2 tap targets below 44px, no aria-live, ProtectedRoute flashes blank

This plan fixes ALL findings in 8 dependency-ordered phases. Each phase is independently testable.

---

## Phase 1: Design Tokens & Color System Foundation

> **Command**: `/normalize`

**Goal**: Define `--color-primary-*` scale in `@theme` so all 18+ `primary-*` usages resolve. Add dark mode CSS infrastructure and `prefers-reduced-motion` global rule.

**Files to modify**:
- `src/index.css`

**Changes**:

1. Add primary color scale inside existing `@theme` block:
   ```
   --color-primary-50: #eef3f9;
   --color-primary-100: #d5e1ef;
   --color-primary-200: #aac3df;
   --color-primary-300: #7fa5cf;
   --color-primary-400: #4e7aab;
   --color-primary-500: #2a5285;
   --color-primary-600: #1e3a5f;   /* brand color */
   --color-primary-700: #172e4d;
   --color-primary-800: #11223a;
   --color-primary-900: #0a1628;
   ```

2. Add semantic surface/text tokens via CSS custom properties + `.dark` overrides:
   ```css
   @layer base {
     :root {
       --surface-primary: #ffffff;
       --surface-secondary: #f9fafb;
       --surface-elevated: #ffffff;
       --text-primary: #111827;
       --text-secondary: #6b7280;
       --border-default: #e5e7eb;
     }
     .dark {
       --surface-primary: #111827;
       --surface-secondary: #1f2937;
       --surface-elevated: #1f2937;
       --text-primary: #f9fafb;
       --text-secondary: #9ca3af;
       --border-default: #374151;
     }
   }
   ```

3. Add global `prefers-reduced-motion` rule (kills all animations/transitions when OS setting enabled)

4. Update `body` to use `background-color: var(--surface-primary); color: var(--text-primary);`

**Test**: `npx vite build` compiles. Buttons using `bg-primary-600` now render navy blue.

---

## Phase 2: Dark Mode Infrastructure & Theme Toggle Hook

> **Command**: `/colorize`

**Goal**: Create theme switching system (light / dark / system) with localStorage persistence.

**Files to create**:
- `src/hooks/useTheme.ts` — reads `pillars-theme` from localStorage, applies `.dark` class to `<html>`, respects `prefers-color-scheme`
- `src/contexts/ThemeContext.tsx` — thin React context wrapper

**Files to modify**:
- `src/App.tsx` — wrap in `<ThemeProvider>`
- `src/i18n/locales/en.json` — add keys: `settings.appearance`, `settings.theme_light`, `settings.theme_dark`, `settings.theme_system`
- `src/i18n/locales/ar.json` — Arabic equivalents

**Test**: Toggle `.dark` class on `<html>` in dev tools; body background changes.

---

## Phase 3: Replace Hardcoded Colors with Tokens

> **Command**: `/normalize`

**Goal**: Eliminate all 6 instances of `bg-[#1e3a5f]` / `text-[#1e3a5f]` / `hover:bg-[#2d5a8f]` and use `primary-*` tokens + add `dark:` variants.

**Files to modify**:
- `src/components/Header.tsx` — `bg-[#1e3a5f]` → `bg-primary-600 dark:bg-primary-800`, sync button `text-[#1e3a5f]` → `text-primary-600`
- `src/components/PinPad.tsx` — `bg-[#1e3a5f]` → `bg-primary-600`, `hover:bg-[#2d5a8f]` → `hover:bg-primary-500`, pin dots `bg-[#1e3a5f]` → `bg-primary-600 dark:bg-primary-400`
- `src/components/BottomNav.tsx` — `text-[#1e3a5f]` → `text-primary-600 dark:text-primary-400`, add `dark:` to bg/border

**Test**: Grep for `#1e3a5f` returns 0 results. Header, PinPad, BottomNav render correctly in both themes.

---

## Phase 4: Fix All `px-*` → `ps-*/pe-*` + Dark Mode Across All Components

> **Command**: `/normalize` then `/colorize`

**Goal**: Sweep all 13 files containing ~40 `px-*` violations. Replace with logical `ps-*/pe-*`. Simultaneously add `dark:` variants to every surface, text, and border class.

**Files to modify** (13 total):

| File | `px-*` count | Dark mode additions |
|------|-------------|---------------------|
| `src/components/Header.tsx` | 4 | badges, button backgrounds |
| `src/components/BottomNav.tsx` | 1 | nav bg, border, text |
| `src/components/PinPad.tsx` | 1 | button bg, number pad |
| `src/components/CameraCapture.tsx` | 8 | all button variants |
| `src/components/ReviewForm.tsx` | 9 | inputs, labels, cards |
| `src/components/AutocompleteSuggestions.tsx` | 2 | list items, borders |
| `src/components/LanguageSwitcher.tsx` | 1 | (already on dark header) |
| `src/pages/HomePage.tsx` | 1 | summary card, expense items |
| `src/pages/RecordPage.tsx` | 5 | all card backgrounds, text |
| `src/pages/ReviewPage.tsx` | 2 | loading/error states |
| `src/pages/ExpensesPage.tsx` | 2 | expense cards, status colors |
| `src/pages/LoginPage.tsx` | 1 | text colors |
| `src/pages/SettingsPage.tsx` | 3 | log viewer |
| `src/components/BaseLayout.tsx` | 0 | `bg-gray-50` → `bg-gray-50 dark:bg-gray-900` |

**Test**: `grep -r "px-" src/components src/pages` returns 0 hits in directional context. Toggle dark mode — all screens render with dark surfaces/text/borders.

---

## Phase 5: Fix All i18n Bugs

> **Command**: `/clarify` then `/harden`

**Goal**: Replace all hardcoded English strings with `t()`, fix locale-unaware date/time/currency formatting.

**Files to create**:
- `src/utils/formatCurrency.ts` — shared `Intl.NumberFormat` formatter using current i18n language

**Files to modify**:

| File | Bug | Fix |
|------|-----|-----|
| `src/pages/ReviewPage.tsx:21` | `'No expense UUID provided'` | `t('review.error_no_uuid')` |
| `src/pages/ReviewPage.tsx:29` | `'Expense not found'` | `t('review.error_not_found')` |
| `src/pages/ReviewPage.tsx:34` | `'Failed to load expense'` | `t('review.error_load_failed')` |
| `src/pages/HomePage.tsx:41,83` | `'EGP'` hardcoded display | Use shared `formatCurrency()` with `i18n.language` |
| `src/pages/ExpensesPage.tsx:45` | `'EGP'` hardcoded fallback | Use shared `formatCurrency()` |
| `src/pages/HomePage.tsx:132` | `toLocaleTimeString([])` | Pass `i18n.language === 'ar' ? 'ar-u-nu-latn' : 'en'` |
| `src/pages/ExpensesPage.tsx:127` | `toLocaleDateString()` no locale | Pass locale from i18n |
| `src/pages/SettingsPage.tsx:14` | `'en-US'` hardcoded | Use i18n language |
| `src/i18n/locales/en.json` | Missing keys | Add new keys |
| `src/i18n/locales/ar.json` | Missing keys | Arabic equivalents |

**New i18n keys**: `common.currency_egp`, `review.error_no_uuid`, `review.error_not_found`, `review.error_load_failed`

**Test**: Switch to Arabic → currency shows "ج.م" with Western numerals. Dates in Arabic locale. Error messages translated.

---

## Phase 6: Fix Accessibility Issues

> **Command**: `/audit` then `/harden`

**Goal**: Fix tap targets, add aria-live, fix ProtectedRoute blank flash, add reduced-motion check to vibrate calls.

**Files to modify**:

| File | Issue | Fix |
|------|-------|-----|
| `src/components/Header.tsx:82` | Sync button `minHeight: '36px'` | → `'44px'`, increase `py-1.5` to `py-2` |
| `src/pages/SettingsPage.tsx:38` | Clear logs button `minHeight: '36px'` | → `'44px'` |
| `src/components/ProtectedRoute.tsx:9` | `return null` on loading | Return centered loading spinner with `role="status"` |
| `src/hooks/useVoiceRecorder.ts:189,216` | `navigator.vibrate()` without motion check | Wrap in `prefers-reduced-motion` check |
| `src/components/Header.tsx` | Sync status not announced | Wrap status area in `aria-live="polite"` |
| `src/pages/RecordPage.tsx` | Transcription result not announced | Wrap in `aria-live="polite"` |

**Test**: All buttons >= 44px. OS reduced-motion enabled → no vibrations. Screen reader announces sync status changes.

---

## Phase 7: Header Simplification, SVG Icons, Settings Overhaul

> **Command**: `/distill` then `/polish`

**Goal**: Reduce header from 7 to 3 elements. Replace emoji nav with SVGs. Rebuild Settings with theme toggle + logout.

### 7A: Header Simplification

**File**: `src/components/Header.tsx`

Simplified structure (3 elements only):
- Left: App name
- Right: Online/offline dot (with sr-only label) + Language switcher
- **Remove**: All sync badges and sync button from header

**File**: `src/pages/HomePage.tsx`

Move sync status into HomePage as a compact bar:
- Show pending/failed counts as inline badges
- "Sync Now" button integrated into this bar
- Only visible when there are pending/failed items

### 7B: SVG Navigation Icons

**File**: `src/components/BottomNav.tsx`

Replace emoji `TabIcon` with inline SVGs (Heroicons outline style):
- Home → house outline
- Expenses → clipboard-document-list
- Record → microphone (slightly larger, as primary action)
- Settings → cog-6-tooth
- Active: `text-primary-600 dark:text-primary-400` with heavier stroke
- Inactive: `text-gray-400 dark:text-gray-500`

### 7C: Settings Page Overhaul

**File**: `src/pages/SettingsPage.tsx`

New layout:
1. **Appearance section**: 3-button segmented control (Light / Dark / System) using ThemeContext
2. **Account section**: Employee name display + Logout button (red, 44px min)
3. **Event Log section**: Collapsible — hidden by default behind "Show Event Log" disclosure button

**New i18n keys** (both files): `settings.logout`, `settings.logout_confirm`, `settings.account`, `settings.event_log_expand`

**Test**: Header fits on 320px viewport in both AR/EN. Nav icons consistent across iOS/Android. Theme toggle works. Logout works.

---

## Phase 8: Review Form Optimization, "Own Money" Field, Onboarding, Success State

> **Command**: `/arrange` then `/delight` then `/onboard`

**Goal**: Optimize the core expense flow for 1000+/day speed.

### 8A: "Own Money" Toggle (Business Requirement)

**Files**: `src/db/types.ts`, `src/db/database.ts`, `src/db/expenses.ts`, `src/components/ReviewForm.tsx`

- Add `paid_with_personal_funds: boolean` to `LocalExpense` type
- Add Dexie version 4 migration (same indexes, add field with default `false`)
- Add toggle switch in ReviewForm after amount field — styled as accessible `role="switch"` button
- AI extraction should also map this field from voice input

### 8B: Category Chip Selector (Replace Dropdown)

**File**: `src/components/ReviewForm.tsx`

Replace `<select>` dropdown (3 taps) with horizontal flex-wrap chip row (1 tap):
- 8 category chips as `<button>` elements
- Active chip: `bg-primary-600 text-white`
- Inactive chip: `bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300`
- Each chip: 44px min-height, `rounded-full`
- "Other" chip still reveals custom text input when selected

### 8C: Quick-Confirm Card

**File**: `src/components/ReviewForm.tsx`

When AI successfully fills both amount AND vendor on a new draft:
- Show compact summary card: "EGP 50.00 at Seoudi — Food & Beverage"
- Large "Confirm" button (full-width, 56px)
- Small "Review Details" text link to expand full form
- Saves ~5 seconds per expense x 1000/day = significant time saved

### 8D: Success Celebration

**File**: `src/pages/ReviewPage.tsx`

After confirm:
- Show success state for 1.5 seconds: green checkmark SVG with scale-in animation
- Text: "Expense Saved!" / "تم حفظ المصروف!"
- Haptic feedback (`navigator.vibrate(100)` with reduced-motion check)
- Then auto-navigate to `/expenses`

### 8E: First-Use Record Hint

**File**: `src/pages/RecordPage.tsx`

- Check `localStorage.getItem('pillars-onboarding-record')`
- If null: show translucent overlay with tooltip pointing to mic button: "Hold to record your expense"
- Tap anywhere or start recording → dismiss + set localStorage flag
- Never shows again

### 8F: Status Consistency

**File**: `src/pages/ExpensesPage.tsx`

- Replace `getStatusIcon` (text chars checkmark/warning/x) with colored dots matching HomePage's `getStatusDot` pattern
- Same colors: green=synced, orange=pending, yellow=error, red=permanently_failed

**New i18n keys** (both files, ~11 keys):
- `review.paid_personal_label`, `review.quick_confirm_title`, `review.quick_confirm_summary`, `review.quick_confirm_button`, `review.review_details`, `review.success_title`, `onboarding.record_hint`

**Test**: Full flow: Record → AI fills → Quick Confirm → Success animation → Expense list with consistent dots. "Own money" toggle persists. First-use hint shows once.

---

## Phase Dependency Graph

```
Phase 1 (Tokens)           ← MUST BE FIRST
├── Phase 2 (Dark mode hook)
│   ├── Phase 3 (Replace hardcoded colors)
│   │   └── Phase 4 (px→ps/pe + dark: everywhere)
│   │       └── Phase 7 (Header + Icons + Settings)
│   └── Phase 7 (Settings needs ThemeContext)
├── Phase 5 (i18n fixes — independent, can parallel 3-4)
├── Phase 6 (Accessibility — independent, can parallel 3-4)
└── Phase 8 (UX improvements — after Phase 4)
```

---

## Commands Summary (Execution Order)

| Phase | Command(s) | Focus |
|-------|-----------|-------|
| 1 | `/normalize` | Define `--color-primary-*` tokens in `@theme`, dark mode CSS vars, reduced-motion |
| 2 | `/colorize` | Create `useTheme` hook, `ThemeContext`, wire into App |
| 3 | `/normalize` | Replace `#1e3a5f` hardcodes → `primary-*` tokens + `dark:` variants |
| 4 | `/normalize` then `/colorize` | Fix 40 `px-*` → `ps-*/pe-*` + add `dark:` to all 13 files |
| 5 | `/clarify` then `/harden` | Fix 9 hardcoded strings, locale-aware formatting, `Intl.NumberFormat` |
| 6 | `/audit` then `/harden` | Tap targets, aria-live, ProtectedRoute spinner, reduced-motion vibrate |
| 7 | `/distill` then `/polish` | Simplify header, SVG nav icons, Settings overhaul with theme toggle |
| 8 | `/arrange` then `/delight` then `/onboard` | "Own money" field, chip categories, quick-confirm, success animation, onboarding hint |
| Final | `/polish` | Final pass for consistency and micro-detail alignment |
| Verify | `/critique` | Re-run critique to measure score improvement |

---

## New Files Summary

| File | Purpose |
|------|---------|
| `src/hooks/useTheme.ts` | Theme preference hook (light/dark/system) |
| `src/contexts/ThemeContext.tsx` | React context provider for theme |
| `src/utils/formatCurrency.ts` | Shared `Intl.NumberFormat` currency formatter |

## New i18n Keys Summary (~27 total)

- **Phase 2**: `settings.appearance`, `settings.theme_light`, `settings.theme_dark`, `settings.theme_system`
- **Phase 5**: `common.currency_egp`, `review.error_no_uuid`, `review.error_not_found`, `review.error_load_failed`
- **Phase 7**: `settings.logout`, `settings.logout_confirm`, `settings.account`, `settings.event_log_expand`
- **Phase 8**: `review.paid_personal_label`, `review.quick_confirm_title`, `review.quick_confirm_summary`, `review.quick_confirm_button`, `review.review_details`, `review.success_title`, `onboarding.record_hint`

---

## Verification Checklist

After all 8 phases:
- [ ] `grep -r "px-" src/components src/pages` → 0 directional padding hits
- [ ] `grep -r "#1e3a5f" src/` → 0 hardcoded color hits
- [ ] `grep -r "primary-" src/` → all resolve (Tailwind build succeeds)
- [ ] Dark mode toggle works in Settings
- [ ] All screens render correctly in both light and dark mode
- [ ] Arabic locale: currency shows "ج.م", dates in Arabic, no Arabic-Indic numerals
- [ ] English locale: currency shows "EGP", dates in English
- [ ] All buttons >= 44px tap target
- [ ] Header fits on 320px viewport in both AR and EN
- [ ] BottomNav uses SVG icons, active state visually distinct
- [ ] "Own money" toggle present in ReviewForm and persists
- [ ] Category chip selector works with 1 tap
- [ ] Quick-confirm card appears when AI fills amount+vendor
- [ ] Success animation plays after confirm
- [ ] First-use hint appears on first Record page visit, then never again
- [ ] ExpensesPage uses colored dots (not text chars) for status
- [ ] ProtectedRoute shows spinner (not blank) during auth check
- [ ] OS reduced-motion → no animations, no vibrations
- [ ] Screen reader announces sync status changes
- [ ] `npm run build` completes without errors
- [ ] `npx vitest run` passes
- [ ] Re-run `/critique` → score improvement toward 30+/40
