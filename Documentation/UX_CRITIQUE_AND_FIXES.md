# UX Critique & Fixes — Mobile Field Use Optimization

**Date**: 2026-04-14
**Focus**: Mobile UX for field expense capture (event coordinators in Egypt)
**Optimization target**: "Capture many, batch-review later" — fast record → minimal review

---

## Issues Found & Fixes Applied

### P0 — Critical

#### 1. Record Button Too Small for Field Use
**Issue**: The hold-to-record button on RecordPage was 80×80px (`w-20 h-20`). For the primary action used 60+ times/day, outdoors, one-handed, this was undersized.
**Fix**: Enlarged to 128×128px (`w-32 h-32`) with larger mic icon (`w-14 h-14`), shadow for depth, and matching recording-state size. The button is now a prominent "panic button" sized for sweaty thumbs in sunlight.
**Files**: `src/pages/RecordPage.tsx`

#### 2. No Continue Option When Max Recording Length Reached
**Issue**: When the 2-minute max was reached, recording stopped with an error message. Users had no way to add more context if their Arabic explanation was longer.
**Fix**: Added "Continue Recording" feature:
- `maxDurationReached` flag in `useVoiceRecorder` hook (replaces error message)
- "Continue Recording" button appears in review state when max was hit
- New segments are concatenated with previous blob via `previousBlobRef`
- Each continuation gets a fresh 2-minute window
- Backend ffmpeg normalization handles imperfect container joins
**Files**: `src/hooks/useVoiceRecorder.ts`, `src/pages/RecordPage.tsx`, i18n files

### P1 — High Priority

#### 3. Re-record Destroys Audio Without Warning
**Issue**: The "Re-record" button immediately deleted the current recording and audio blob with zero confirmation. One mis-tap = lost recording.
**Fix**: Added inline confirmation dialog. Tapping "Re-record" now shows a panel with "Delete & Re-record" and "Keep it" buttons. No `window.confirm` — stays within the app's visual language.
**Files**: `src/pages/RecordPage.tsx`, i18n files

#### 4. HomePage Had Too Many Competing Zones
**Issue**: HomePage displayed 5 elements at roughly equal visual weight: sync bar, greeting, record button, today's summary, recent list. The Record button (primary action) was visually sandwiched.
**Fix**:
- Removed greeting text (no functional value, wasted visual processing 60+ times/day)
- Made Record button larger (72px tall, text-xl, red background, shadow, rounded-2xl) to dominate
- Record button is now unmistakably the hero of the page
**Files**: `src/pages/HomePage.tsx`

#### 5. Permanently Failed Expenses Had No Recovery Path
**Issue**: Expenses with `permanently_failed` status showed as dead-end red cards. Not tappable, no CTA, no guidance.
**Fix**:
- Added help text: "Could not sync. Contact your admin or remove it."
- Added "Remove" button with inline delete confirmation (confirm/cancel)
- Delete uses `db.expenses.delete()` to clean up the user's list
**Files**: `src/pages/ExpensesPage.tsx`, i18n files

#### 6. Post-Confirm Navigation Broke Fast Loop
**Issue**: After confirming an expense in ReviewForm, navigation went to `/expenses`. For 60+ recordings/day, the user had to tap "Record" again each time.
**Fix**: Post-confirm navigation now goes to `/record`, creating a tight Record → Review → Record loop. Users can still access Expenses list via the bottom nav at any time.
**Files**: `src/pages/ReviewPage.tsx`

#### 12. No Way Out of ReviewPage Back to Expenses List
**Issue**: ReviewPage (`/review?expense=uuid`) had no back button or header to return to the expenses list. The only options were "Confirm" (→ `/record`) and "Cancel" (`navigate(-1)` — unreliable if no browser history). Users arriving via deep link, bookmark, or page refresh had no way to navigate back. Additionally, after editing an existing expense, confirm navigated to `/record` instead of `/expenses`, which broke the expected flow when coming from the expenses list.
**Fix**:
- Added a sticky top header bar to ReviewForm with a back chevron arrow and page title, navigating to `/expenses`
- Back arrow uses `rtl:rotate-180` for correct direction in Arabic
- Changed post-confirm navigation: editing an existing expense → `/expenses`, confirming a new AI draft → `/record` (fast capture loop preserved)
- Added `review.back_to_expenses` translation key (AR + EN)
**Files**: `src/components/ReviewForm.tsx`, `src/pages/ReviewPage.tsx`, `src/i18n/locales/ar.json`, `src/i18n/locales/en.json`

### P2 — Medium Priority

#### 7. Status Dots Too Small for Outdoor Use
**Issue**: Sync status indicators were 8px (`w-2 h-2`) on HomePage and 10px (`w-2.5 h-2.5`) on ExpensesPage. Invisible in direct sunlight.
**Fix**: Enlarged to 12px (`w-3 h-3`) on both pages. Online indicator in Header enlarged to 10px (`w-2.5 h-2.5`).
**Files**: `src/pages/HomePage.tsx`, `src/pages/ExpensesPage.tsx`, `src/components/Header.tsx`

#### 8. BottomNav Did Not Distinguish Record as Primary Action
**Issue**: All 4 bottom nav tabs had equal visual weight. Record was one of four identical gray icons.
**Fix**: Record tab now renders as a red circle with white mic icon, slightly raised (`-translate-y-2`), with shadow. Visually dominates the nav bar as a mini-FAB. Other tabs remain as text + icon.
**Files**: `src/components/BottomNav.tsx`

#### 9. `window.confirm` for Logout Broke Visual Language
**Issue**: Logout used native `window.confirm()` dialog — jarring on mobile, breaks the app's design language.
**Fix**: Replaced with inline confirmation. Tapping "Logout" reveals "Yes, Logout" and "Cancel" buttons within the account card. Stays consistent with the app's UI patterns.
**Files**: `src/pages/SettingsPage.tsx`, i18n files

#### 10. Project/Vendor Autocomplete Only Worked While Typing
**Issue**: Autocomplete suggestions only appeared after the user started typing. For the project field especially, users often reuse the same projects — they should see top suggestions immediately.
**Fix**: Added focus-based autocomplete. When the vendor or project input is focused (even with empty input), the top 5 most-used entries from the glossary are shown. Sorted by `usage_count` descending. Uses `onFocus`/`onBlur` handlers with 200ms blur delay to prevent click race conditions.
**Files**: `src/components/ReviewForm.tsx`

#### 11. Camera Capture Section Was Buried
**Issue**: Receipt photo capture was positioned below `mt-12 border-t pt-8` — a massive visual gap that most users would never scroll to discover.
**Fix**: Tightened spacing to `mt-8 pt-6`. Still visually separated but closer to the main content area.
**Files**: `src/pages/RecordPage.tsx`

---

## Translation Keys Added

### English (`src/i18n/locales/en.json`)
| Key | Value |
|-----|-------|
| `recorder.continue_recording` | Continue Recording |
| `recorder.max_reached_info` | Maximum length reached. Continue or review now. |
| `recorder.confirm_re_record` | This will delete your current recording. |
| `recorder.confirm_re_record_yes` | Delete & Re-record |
| `recorder.confirm_re_record_no` | Keep it |
| `expenses.permanently_failed_help` | Could not sync. Contact your admin or remove it. |
| `expenses.delete_expense` | Remove |
| `expenses.confirm_delete` | Remove this expense? |
| `expenses.confirm_delete_yes` | Remove |
| `expenses.confirm_delete_no` | Cancel |
| `settings.logout_yes` | Yes, Logout |
| `settings.logout_no` | Cancel |
| `review.back_to_expenses` | Back to expenses |

### Arabic (`src/i18n/locales/ar.json`)
Matching keys added in Arabic.

---

## Architecture Notes

### Continue Recording — Blob Concatenation
The "Continue Recording" feature concatenates audio blobs from multiple MediaRecorder sessions. Each segment produces a WebM/Opus blob. When the user continues:
1. The current `audioBlob` is saved to `previousBlobRef`
2. A new MediaRecorder session starts with fresh chunks
3. On stop, the new segment is combined: `new Blob([previousBlob, newSegment])`

This produces a technically imperfect container (two WebM headers), but:
- The backend ffmpeg normalization (`16kHz mono WAV`) handles it correctly
- Playback in the browser works for the combined blob
- Each continuation gets a fresh 2-minute timer

### Fast Capture Loop
The "capture many, batch-review later" optimization creates this flow:
```
Record → (auto-transcribe) → Review → (quick-confirm or edit) → Record → ...
```
The loop is tight because:
- Post-confirm for new drafts navigates to `/record` (fast capture loop)
- Post-confirm for edits (status `pending_sync`/`synced`/`error`) navigates to `/expenses` (user was reviewing past entries)
- Quick-confirm works in one tap when AI gets it right
- RecordPage auto-creates a new draft expense on mount
- Expenses list is accessible anytime via bottom nav
- ReviewForm has a sticky back header that always navigates to `/expenses`

### Focus-Based Autocomplete
The glossary autocomplete now triggers on input focus (not just on typing). When focused with empty input, it queries all entries for that field and sorts by `usage_count`. This means frequently-used vendors and projects appear as suggestions immediately, reducing typing for repeat entries.
