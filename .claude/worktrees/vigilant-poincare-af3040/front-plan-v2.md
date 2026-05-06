# Pillars Voice Ops — Implementation Plan v2

**Round:** 2 (post-critique, post-v1-rebuild)
**Prior context:** See `front-plan.md` for tokens, bans, copy glossary, and aesthetic direction. All of that still applies — v2 does **not** change the design system, only extends it.

**Score trajectory:**
- Original (before v1): 15/40 — Poor
- After v1 rebuild: 31/40 — Good
- Target after v2: 36+/40 — Excellent

**Scope:** Six focused fixes. No token changes. No copy rewrites. No framework changes. All work lives in `ui-ux-reference/`.

---

## 1. Non-Negotiables (carry-overs from v1)

These still hold — do not violate under any issue:

- `dir="rtl"` and `lang="ar"` on every new file
- IBM Plex Sans Arabic as primary font; same Google Fonts `<link>` block
- Same `tailwind.config` (brand, ink, paper, success, warning, danger tokens)
- No `font-black`, no `backdrop-blur`, no gradients, no glow, no rounded-full on rectangles
- No Material Symbols CDN — inline SVG only
- Every interactive element has `focus-visible:outline` state
- 44×44px minimum tap target
- Every `@keyframes` animation has `@media (prefers-reduced-motion: reduce)` escape

---

## 2. Issue-by-Issue Implementation

### Issue 1 — Resolve dual-primary on main-hub  [P1]

**Problem:** Two `bg-brand-500` circles on one screen (hero mic at line 68 + bottom-nav "تسجيل" at line 153) split primary attention.

**File:** `ui-ux-reference/main-hub.html`

**Exact edits:**

- **Line 153** — middle bottom-nav button: replace the entire class string
  - FROM: `class="flex flex-col items-center gap-1.5 font-sans font-medium text-caption text-brand-500 bg-brand-500 text-white rounded-lg px-4 py-2 active:bg-brand-700 active:scale-[0.96] transition-all shadow-e2"`
  - TO: `class="flex flex-col items-center gap-1.5 font-sans font-medium text-caption text-ink-500 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"`
- **Line 155** — change the `<svg fill="currentColor">` to inherit `text-ink-500` (remove explicit color attr if present). The icon stays identical.

**Rationale:** The bottom nav becomes a 3-tab flat group (الرئيسية / تسجيل / السجل), all equal weight. The hero mic becomes the sole "record" surface on the hub. No competing brand-green circles.

**Acceptance:**
- `grep -c "bg-brand-500" main-hub.html` returns exactly **1** (the hero button)
- Bottom nav `<button>` elements all use `text-ink-500` when inactive and `text-brand-700` on hover
- The word "تسجيل" remains — only its styling changes

---

### Issue 2 — Promote state comments to first-class artboards  [P1]

**Problem:** Offline, recording, empty, error, saving, locked-out are all commented-out `<!-- ... -->` blocks inside the happy-path files. They aren't designed; they're stashed.

**Solution:** Create 7 new files. Each is a complete, standalone HTML page (same head, same tokens, same font load) representing one state.

**Files to create:**

| File | Purpose | Derived from |
|------|---------|--------------|
| `ui-ux-reference/main-hub-offline.html` | Offline banner state | main-hub.html lines 167–175 comment |
| `ui-ux-reference/main-hub-recording.html` | Mid-recording overlay | main-hub.html lines 177–183 comment |
| `ui-ux-reference/main-hub-transcribing.html` | "بيحلّل الصوت…" state | NEW — covers the 1–4s gap between stop-record and review sheet |
| `ui-ux-reference/main-hub-empty.html` | First-ever launch, no expenses yet | main-hub.html lines 185–191 comment |
| `ui-ux-reference/review-sheet-saving.html` | Submit pending | review-sheet.html lines 168–174 comment |
| `ui-ux-reference/review-sheet-offline.html` | Will-sync-later variant | review-sheet.html lines 161–166 comment |
| `ui-ux-reference/pin-login-error.html` | Wrong PIN, shake+danger | pin-login.html lines 114–128 comment |
| `ui-ux-reference/pin-login-locked.html` | Rate-limited, 00:30 countdown | pin-login.html lines 130–133 comment |

**Per-file specifications:**

#### main-hub-offline.html
- Header chip: `bg-ink-100` with offline-cloud SVG + text "غير متصل" in `text-ink-700`
- Yellow strip below header: `bg-warning-bg/30 border-y border-warning-bg` with text "المصاريف بتتسجل هنا، هتترفع لما النت يرجع" + count chip showing queued items
- Rest of hub identical to main-hub.html
- Activity rows for "في الانتظار" items should bold the queue-count

#### main-hub-recording.html
- Full-screen overlay covering the hero area
- Hero mic becomes `bg-danger-fg` (red), receives `.record-pulse` class (animation already in the head)
- Large `text-h1` timer "00:04" above the pulsing mic
- Live waveform placeholder: 24 vertical bars with varying heights, `bg-danger-fg`, animating via inline CSS
- Secondary action below: "إلغاء" as text-link
- Third action: "تم" as `bg-brand-500` confirm button (stops recording, advances to transcribing)

#### main-hub-transcribing.html
- Same layout as recording, but mic becomes `bg-brand-500` static (no pulse)
- Replace timer with: 3-dot loading animation (`@keyframes dots`) + text "بيحلّل الصوت"
- Below: muted text "ده بياخد ثانيتين" in `text-ink-500 text-caption`
- Cancel affordance: "إلغاء" text-link

#### main-hub-empty.html
- Same header, hero mic identical
- Replace "آخر المصاريف" list with a centered empty state:
  - Icon: clock (w-12 h-12 text-ink-300)
  - Body: `text-body text-ink-500 max-w-xs` — "ابدأ بتسجيل أول مصروف — اضغط المايك في الأعلى"
  - No "عرض الكل" link
- Bottom nav identical

#### review-sheet-saving.html
- Clone of review-sheet.html
- Primary button at line ~149 becomes disabled spinner variant (already in comment block, lines 169–173)
- All form fields become `readonly` and `opacity-75 cursor-not-allowed`
- Cancel button hidden (can't abort mid-save)

#### review-sheet-offline.html
- Clone of review-sheet.html
- AI confidence hint (lines 142–145) replaced by an info hint:
  - `bg-ink-50 border border-ink-100`, ink-cloud icon, text "هيترفع لما النت يرجع"
- Primary button text changes to: "حفظ — هيترفع لما النت يرجع"
- Button stays `bg-brand-500` (still the primary action, just honest about the consequence)

#### pin-login-error.html
- Clone of pin-login.html
- 4 PIN dots: all `bg-danger-fg`, wrapped in a `<div class="shake">` (shake keyframes already in head)
- Danger message below dots: "الرقم غير صحيح — حاول مرة أخرى" in `text-body text-danger-fg`
- Numpad unchanged and fully functional

#### pin-login-locked.html
- Clone of pin-login.html
- 4 PIN dots: all `bg-ink-300` (inactive)
- Lock icon (w-8 h-8 text-ink-500) above a countdown: "حاول تاني بعد 00:30"
- Numpad buttons become `opacity-50 pointer-events-none`

**Acceptance per new file:**
- Has full `<head>` including Tailwind CDN, Google Fonts, tailwind.config block
- `dir="rtl"` and `lang="ar"` present
- No `backdrop-blur`, no `font-black`, no gradients
- Focus-visible outlines on every interactive element
- File opens standalone in a browser and renders correctly

**Additionally:** After the new files exist, remove the now-redundant `<!-- STATE: ... -->` comment blocks from the three v1 files. Those comments were scaffolding; the real screens replace them.

---

### Issue 3 — Peak-end success moment after تأكيد وحفظ  [P2]

**Problem:** The most emotionally charged second in the app (did-it-save?) is silent.

**File to create:** `ui-ux-reference/main-hub-success-toast.html`

**Specifications:**
- Same layout as main-hub.html with one new `<div>` absolutely positioned above the bottom nav
- Toast container: `fixed bottom-24 left-1/2 -translate-x-1/2 px-4 py-3 rounded-pill bg-brand-900 text-white shadow-e2 flex items-center gap-2`
- Content: brand checkmark icon (w-5 h-5) + text "اتسجل — ٢٥٠٠ ج.م لأمازون"
- Fade-out CSS: `@keyframes toastFade { 0%{opacity:0;transform:translate(-50%,8px)} 15%{opacity:1;transform:translate(-50%,0)} 85%{opacity:1} 100%{opacity:0;transform:translate(-50%,-4px)} }` — 3s duration, 1 iteration
- Include `@media (prefers-reduced-motion: reduce) { .toast { animation: none; opacity: 1; } }`

**Additionally:** In main-hub.html, add the new-expense-row-entrance animation placeholder as a CSS keyframes definition in the style block (no JS — this is a reference artifact). First activity row can carry `class="new-row-enter"`:
- `@keyframes newRow { 0%{opacity:0;transform:translateY(-8px);background-color:rgba(26,163,127,0.08)} 60%{background-color:rgba(26,163,127,0.08)} 100%{opacity:1;transform:translateY(0);background-color:transparent} }`

**Acceptance:**
- Toast uses `bg-brand-900`, not brand-500 (differentiated from primary action)
- Copy is specific ("٢٥٠٠ ج.م لأمازون"), not generic ("تم الحفظ")
- Reduced-motion escape is present

---

### Issue 4 — Strip generic shadows from activity rows  [P2]

**Problem:** `shadow-e1` on the 3 activity rows softens the design and reads as templated AI-default.

**File:** `ui-ux-reference/main-hub.html` (and clones: main-hub-offline, main-hub-empty)

**Exact edits:**
- **Lines 91, 109, 127** — the 3 activity `<div>` elements:
  - REMOVE: `shadow-e1`
  - KEEP: `border border-ink-100` (visual separation retained)
  - CHANGE: `bg-paper-raised` → `bg-paper-raised` (unchanged) **or** optionally switch to `bg-paper` for a flatter look and let the border do all the work. Pick one and stay consistent.

**Reserved use of shadows going forward:**
- `shadow-e2` — only on the hero mic (elevated FAB) and the success toast
- `shadow-sheet` — only on the bottom-sheet modal (review-sheet)
- `shadow-e1` — deprecated for card rows; reserved for future floating menus/tooltips only

**Acceptance:**
- `grep -c "shadow-e1" main-hub.html` returns **0**
- The 3 activity rows are visually distinct via border alone
- No regression in perceived hierarchy (the rows still read as tappable)

---

### Issue 5 — Polish items  [P3]

Combine these into a single "polish pass" after issues 1–4 land:

**5a. Amount field aria-label  —** `ui-ux-reference/review-sheet.html` line 100:
- Add `aria-label="المبلغ بالجنيه المصري"` to the `<input>`.

**5b. Fix dropdown chevron  —** `ui-ux-reference/review-sheet.html` line 137:
- Replace the SVG `d` attribute:
  - FROM: `d="M19 14l-7 7m0 0l-7-7m7 7V3"` (this is a "to-bottom" arrow, wrong metaphor)
  - TO: `d="M19 9l-7 7-7-7"` (simple caret-down)

**5c. Enlarge PIN dots  —** `ui-ux-reference/pin-login.html` lines 74–77:
- Change all 4 dots from `w-4 h-4` → `w-5 h-5` (20px for outdoor legibility).

**5d. Vendor chip row wrapping  —** `ui-ux-reference/review-sheet.html` line 110:
- Add `overflow-x-auto scrollbar-none` as an alternative to `flex-wrap` — horizontal scroll on narrow viewports prevents accidental taps when wrapping pushes chips into the adjacent row.
- **OR** keep `flex-wrap` but add `gap-y-2` to separate wrapped rows clearly. Pick one; document the choice.

**5e. aria-live for sync status chips  —** `ui-ux-reference/main-hub.html` lines 101–104, 119–122, 137–140:
- Wrap each sync-status `<div>` in `<span role="status" aria-live="polite">` so screen readers announce "تم الحفظ" / "في الانتظار" without requiring focus.

**Acceptance:**
- Running a screen reader on review-sheet announces "المبلغ بالجنيه المصري، خانة إدخال"
- Dropdown chevron looks like a down-caret, not a down-arrow
- PIN dots at 20px are visibly larger in comparison against ink-300 border
- No new anti-patterns introduced

---

### Issue 6 — Dark mode sample  [P3, optional]

**Problem:** `dark` tokens exist in Tailwind config but no reference file demonstrates them.

**File to create:** `ui-ux-reference/main-hub-dark.html`

**Specifications:**
- Clone main-hub.html
- Add `<html lang="ar" dir="rtl" class="dark">` (triggers Tailwind dark variant)
- Replace all top-level backgrounds: `bg-paper` → `dark:bg-dark-paper`, `bg-paper-raised` → `dark:bg-dark-raised`, `bg-ink-50` → `dark:bg-dark-sunk`
- Text: `text-ink-900` → `dark:text-dark-ink900`, `text-ink-500` → `dark:text-dark-ink500`
- Borders: `border-ink-100` → `dark:border-dark-sunk`
- Brand colors unchanged — they work in both modes
- Add a prominent comment at the top: `<!-- DARK MODE REFERENCE — demonstrates the dark.* token family from front-plan.md -->`

**Acceptance:**
- Opens without visual artifacts
- Contrast passes WCAG AA throughout (the dark.ink900 `#f1f3f1` on dark.paper `#0e1513` passes)
- brand-500 text on dark.raised backgrounds still legible

---

## 3. Execution Order

Run in this sequence to avoid rework:

1. **Issue 1** (dual-primary fix) — 5-minute edit to one file
2. **Issue 4** (strip shadows) — 5-minute edit, shares file with Issue 1
3. **Issue 2** (8 new state files) — ~45 minutes, bulk of the work
4. **Issue 3** (success toast + row-entrance) — ~10 minutes, one new file
5. **Issue 5** (polish 5a–5e) — ~10 minutes, scattered edits
6. **Issue 6** (dark mode, optional) — ~10 minutes if time permits

**Total estimate:** 75–90 minutes for all P1+P2, another 20 minutes for P3.

---

## 4. Acceptance Checklist (run after all issues)

Automated checks (grep-based):

```bash
# In ui-ux-reference/
grep -l "bg-brand-500" main-hub.html         # Expect exactly 1 match (hero mic)
grep -c "shadow-e1" main-hub.html            # Expect 0
grep -c "<!-- STATE:" *.html                 # Expect 0 (all promoted to files)
grep -L "dir=\"rtl\"" *.html                 # Expect no output (all files RTL)
grep -L "IBM Plex Sans Arabic" *.html        # Expect no output
grep -c "font-black\|backdrop-blur" *.html   # Expect 0 per file
grep -c "prefers-reduced-motion" *.html      # Expect ≥1 in any file with @keyframes
```

Manual checks:

- [ ] Open each new file in the preview panel — renders correctly, no console errors
- [ ] Tab through main-hub.html — focus ring visible on every interactive element, logical order (RTL)
- [ ] Zoom to 200% on pin-login.html — layout holds, numpad remains reachable
- [ ] Emulate offline in devtools on main-hub-offline.html — the state is the design, no JS required
- [ ] Verify aria-label on amount field with a screen reader
- [ ] Confirm success toast fades without `prefers-reduced-motion`, stays static with it

---

## 5. What This Plan Does NOT Change

Explicitly out of scope — do not touch:

- Tailwind config tokens (still the v1 palette)
- Copy glossary from `front-plan.md` §6
- The 3 v1 files' fundamental structure (edits are surgical)
- Any of the brand colors or type scale
- RTL direction or font loading
- The decision to use a bottom-sheet for review (modal anti-pattern was noted but accepted for this surface — revisit in v3 if the app grows to web-first)

---

## 6. Target Score After v2

| Heuristic | v1 | v2 Target | How |
|-----------|-----|-----------|-----|
| Visibility of Status | 3 | 4 | Transcribing + saving states designed |
| Match Real World | 4 | 4 | — |
| User Control | 3 | 4 | Cancel visible in recording/transcribing |
| Consistency | 4 | 4 | — |
| Error Prevention | 3 | 3 | — |
| Recognition | 4 | 4 | — |
| Flexibility | 3 | 3 | — |
| Aesthetic & Minimalist | 3 | 4 | Shadows stripped, dual-primary resolved |
| Error Recovery | 2 | 4 | Error states designed, not commented |
| Help & Documentation | 2 | 3 | Empty state guides first-timer |
| **Total** | **31/40** | **37/40** | Excellent band |

---

## 7. Deliverables

After execution, the `ui-ux-reference/` directory should contain:

**v1 files (edited):**
- main-hub.html
- pin-login.html
- review-sheet.html

**v2 new files (created):**
- main-hub-offline.html
- main-hub-recording.html
- main-hub-transcribing.html
- main-hub-empty.html
- main-hub-success-toast.html
- review-sheet-saving.html
- review-sheet-offline.html
- pin-login-error.html
- pin-login-locked.html
- main-hub-dark.html *(optional)*

**Total:** 3 edited + 9–10 new = 12–13 HTML files.

---

*End of plan v2.*
