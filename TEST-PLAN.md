# Pillars Voice Ops — Comprehensive Manual Browser Test Plan

## Context

Full end-to-end manual browser testing of the Pillars Voice Ops PWA application.
The goal is to verify every user-facing feature, UI/UX element, and real-life user story
using the Playwright MCP browser tools against the running application.

**Application State:**
- Frontend: Running on `http://localhost:5173` (Vite dev server)
- Backend: Docker containers up but **API is crashing** — needs a bug fix first
- Database: PostgreSQL 16 running healthy on Docker

---

## Phase 0: Pre-requisites — Fix Backend Bug

**BLOCKER:** The backend API fails to start due to a slowapi decorator error in `backend/app/routers/expenses.py`.

The `@limiter.limit("10/minute")` decorator on `upload_expense_endpoint` requires a `request: Request` parameter in the function signature (slowapi inspects the signature for it). The `audio.py` router does it correctly — `expenses.py` is missing it.

### Fix Required
- **File:** `backend/app/routers/expenses.py:17`
- **Action:** Add `request: Request` parameter to the function signature (import `Request` from `fastapi`)
- **Verify:** `docker compose restart api` and confirm `GET /health` returns 200

---

## Phase 1: Authentication Flow

### Test 1.1 — Login Page Renders (Arabic Default)
- Navigate to `http://localhost:5173`
- **Expected:** Redirected to `/login` (ProtectedRoute)
- **Verify:** Page shows Arabic text (RTL layout), PIN pad visible
- **Verify:** Title says login prompt in Arabic
- **Verify:** PIN pad has digits 0-9, Clear button, Submit button
- **Verify:** All buttons >= 44x44px tap targets

### Test 1.2 — Invalid PIN Entry
- Enter incorrect PIN (e.g., `0000`)
- Click Submit
- **Expected:** Error message appears in Arabic: "Invalid PIN"
- **Verify:** PIN dots are cleared after failed attempt
- **Verify:** Error styling is visible (red text)

### Test 1.3 — Successful PIN Login
- Enter valid PIN (check seeded employee PINs in database)
- Click Submit
- **Expected:** Redirected to `/` (HomePage)
- **Verify:** Header appears with app name, online/offline indicator, Sync Now button, language switcher
- **Verify:** Bottom navigation appears with 4 tabs (Home, Expenses, Record, Settings)
- **Verify:** JWT token stored in localStorage (`pillars-auth-token`)

### Test 1.4 — Session Persistence
- After successful login, refresh the page (F5)
- **Expected:** Still on HomePage (not redirected to login)
- **Verify:** Auth token verified via `/auth/verify` endpoint

### Test 1.5 — Rate Limiting (Optional — destructive)
- Enter wrong PIN 5 times rapidly
- **Expected:** Rate limit error message with retry countdown
- **Verify:** PIN pad becomes disabled during lockout period

---

## Phase 2: Navigation & Layout

### Test 2.1 — Bottom Navigation
- Click each nav tab: Home, Expenses, Record, Settings
- **Expected:** Each navigates to correct route (`/`, `/expenses`, `/record`, `/settings`)
- **Verify:** Active tab is visually highlighted
- **Verify:** All nav icons render correctly
- **Verify:** Nav bar is fixed at bottom (64px height)

### Test 2.2 — Header Bar
- **Verify:** App name "Pillars Voice Ops" (or Arabic equivalent) displayed
- **Verify:** Online/Offline indicator (green/red dot + text)
- **Verify:** "Sync Now" button visible and clickable
- **Verify:** Language switcher button visible
- **Verify:** Header is sticky at top (56px height, dark blue #1e3a5f background)

### Test 2.3 — Language Switching
- Click language switcher button
- **Expected:** UI switches from Arabic (RTL) to English (LTR)
- **Verify:** All text changes to English
- **Verify:** Layout direction reverses (text alignment, padding)
- **Verify:** localStorage `pillars-lang` updated to `'en'`
- Click again to switch back to Arabic
- **Verify:** RTL layout restored, Arabic text shown
- **Verify:** localStorage `pillars-lang` updated to `'ar'`

### Test 2.4 — Settings Page (Placeholder)
- Navigate to `/settings`
- **Expected:** "Coming Soon" placeholder content
- **Verify:** Page renders without errors

---

## Phase 3: Home Page

### Test 3.1 — Home Page Content
- Navigate to `/` (Home)
- **Verify:** Welcome message with checkmark icon
- **Verify:** App name displayed
- **Verify:** "Shell loaded successfully" message (or Arabic equivalent)
- **Verify:** Content is centered and readable

---

## Phase 4: Record Page — Voice Recording

### Test 4.1 — Record Page Initial State
- Navigate to `/record`
- **Verify:** Red microphone button visible (80x80px, round)
- **Verify:** "Hold to Record" instruction text below button
- **Verify:** Camera section visible below (separated by border)
- **Verify:** No error messages on initial load

### Test 4.2 — Microphone Permission
- First visit: browser should prompt for microphone permission
- Grant permission
- **Verify:** Recording button becomes active (red, not gray)
- **Verify:** Permission state changes from 'prompt' to 'granted'

### Test 4.3 — Voice Recording Flow
- Press and hold the red button
- **Expected:** After 300ms hold threshold, recording starts
- **Verify:** Pulsing animation appears on button
- **Verify:** Duration timer starts counting (MM:SS format)
- **Verify:** "Recording" and "Release to stop" text appears
- Release the button after a few seconds
- **Expected:** Recording stops, enters "review" state
- **Verify:** Play/Pause button appears (AudioPlayback component)
- **Verify:** Duration shows recorded time
- **Verify:** "Review Expense" button appears
- **Verify:** "Re-record" button appears

### Test 4.4 — Audio Playback
- After recording, click Play button
- **Expected:** Audio plays back
- **Verify:** Button toggles to Pause icon during playback
- Click Pause
- **Expected:** Playback stops

### Test 4.5 — Re-record
- Click "Re-record" button
- **Expected:** Returns to idle state
- **Verify:** Red record button reappears
- **Verify:** Previous recording is discarded

### Test 4.6 — Navigate to Review
- Record audio, then click "Review Expense"
- **Expected:** Navigates to `/review?expense=<uuid>`
- **Verify:** URL contains expense UUID parameter

---

## Phase 5: Record Page — Camera Capture

### Test 5.1 — Camera Section Initial State
- On Record page, scroll to camera section
- **Verify:** "Take Photo" button visible
- **Verify:** "Choose from Gallery" button visible
- **Verify:** Both buttons >= 44px tap targets

### Test 5.2 — Take Photo
- Click "Take Photo"
- **Expected:** Camera opens (browser camera API)
- Take a photo
- **Expected:** Preview state with Confirm/Retake buttons
- **Verify:** Image preview displayed

### Test 5.3 — Confirm Photo
- Click "Confirm"
- **Expected:** Image saved, shows thumbnail with "Remove" option
- **Verify:** "Replace" button appears for taking new photo

### Test 5.4 — Remove Photo
- Click "Remove Photo" (red button)
- **Expected:** Returns to empty state
- **Verify:** Take Photo/Choose from Gallery buttons reappear

### Test 5.5 — Choose from Gallery
- Click "Choose from Gallery"
- **Expected:** File picker opens
- Select an image file
- **Verify:** Compression message shows briefly
- **Verify:** Image preview appears

---

## Phase 6: Review Page & Form

### Test 6.1 — Review Page Loading
- Navigate from Record page via "Review Expense" button
- **Verify:** Loading spinner appears briefly
- **Verify:** Review form renders with all fields

### Test 6.2 — Review Form Fields
- **Verify** all form fields are present:
  - Amount (text input, decimal keyboard on mobile)
  - Vendor (text input with autocomplete)
  - Category (dropdown select)
  - Project (text input with autocomplete)
  - Notes (textarea)
- **Verify:** All inputs have labels (from i18n)
- **Verify:** All inputs >= 44px height
- **Verify:** Confirm button is DISABLED (amount and vendor required)

### Test 6.3 — Amount Input with Arabic Numeral Conversion
- Type Arabic-Indic numerals: `١٢٣`
- **Expected:** Automatically converted to Western: `123`
- **Verify:** Display shows `123` not `١٢٣`

### Test 6.4 — Category Dropdown
- Open category dropdown
- **Verify** all 8 categories listed:
  - Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other
- Select "Other"
- **Expected:** Custom category text input appears below
- **Verify:** Custom category input renders properly

### Test 6.5 — Form Validation
- Leave Amount and Vendor empty
- **Verify:** Confirm button is disabled (gray, cursor-not-allowed)
- **Verify:** Hint text "Amount and vendor are required" (or Arabic equivalent) shown
- Fill in Amount: `50.00`
- Fill in Vendor: `Starbucks`
- **Verify:** Confirm button becomes enabled (primary color, clickable)

### Test 6.6 — Confirm Expense
- Fill in Amount, Vendor, and optionally Category
- Click Confirm
- **Expected:** Navigates to `/expenses`
- **Verify:** Expense appears in the list with status `pending_sync`
- **Verify:** IndexedDB expense record updated with form values

### Test 6.7 — Cancel Button
- On Review page, click Cancel
- **Expected:** Navigates back (history.back)
- **Verify:** No data saved/changed

### Test 6.8 — Raw Transcription Display
- If expense has `raw_transcription` in IndexedDB
- **Verify:** Read-only transcription block appears at top of form
- **Verify:** Gray background, clearly marked as AI transcription

---

## Phase 7: Expenses Page

### Test 7.1 — Empty State
- Clear all expenses from IndexedDB (fresh state)
- Navigate to `/expenses`
- **Verify:** Empty state icon displayed
- **Verify:** "Expenses" heading shown
- **Verify:** "Coming Soon" text (placeholder message)

### Test 7.2 — Expense List with Data
- Create expenses through the Record→Review flow
- Navigate to `/expenses`
- **Verify:** Expenses listed newest-first
- **Verify:** Each card shows: Vendor, Category, Amount (formatted), Date
- **Verify:** Status badge colors:
  - `pending_sync`: orange
  - `synced`: green with checkmark
  - `error`: yellow with warning icon
  - `permanently_failed`: red with X icon

### Test 7.3 — Currency Formatting
- Create expense with amount `50.00` and no explicit currency
- **Verify:** Displays as `EGP 50.00` (default currency)

---

## Phase 8: Header Sync Features

### Test 8.1 — Online/Offline Indicator
- With backend running: **Verify** green dot + "Online" text
- Stop backend: **Verify** red dot + "Offline" text (after 30s poll interval)

### Test 8.2 — Pending Sync Badge
- Create an expense (confirm through Review form)
- **Verify:** Orange badge appears in header showing pending count (e.g., "1 pending")

### Test 8.3 — Sync Now Button
- With pending expenses and backend online
- Click "Sync Now"
- **Expected:** Sync triggers, expenses upload to backend
- **Verify:** On success, pending badge decreases/disappears
- **Verify:** Expense status changes to `synced` (green) on Expenses page

### Test 8.4 — Sync Failure Handling
- Create expense, then stop backend
- Click "Sync Now"
- **Expected:** Sync fails gracefully
- **Verify:** Expense status changes to `error` with failure reason
- **Verify:** No crash or unhandled error

---

## Phase 9: Bilingual UI/UX Verification

### Test 9.1 — Arabic (RTL) Full Walkthrough
- Set language to Arabic
- Walk through entire flow: Login → Home → Record → Review → Expenses
- **Verify** on every page:
  - Text direction is RTL
  - Text alignment is right-aligned (text-start in RTL = right)
  - Padding uses logical properties (ps/pe not pl/pr)
  - No Arabic-Indic numerals (٠-٩) anywhere — all Western (0-9)
  - All translated strings render (no missing i18n keys showing as raw keys)

### Test 9.2 — English (LTR) Full Walkthrough
- Switch to English
- Repeat same flow
- **Verify** LTR layout, left-aligned text, English translations

### Test 9.3 — Language Persistence
- Set language to English, close browser tab, reopen
- **Expected:** English persists (from localStorage `pillars-lang`)

---

## Phase 10: Responsive & Mobile UX

### Test 10.1 — Mobile Viewport (375x812 — iPhone X)
- Resize browser to mobile dimensions
- **Verify:** All pages render without horizontal scroll
- **Verify:** Header and BottomNav don't overlap content
- **Verify:** Tap targets all >= 44x44px
- **Verify:** Forms are full-width and usable

### Test 10.2 — Desktop Viewport (1440x900)
- Resize to desktop
- **Verify:** Content is centered with max-width constraints
- **Verify:** Layout doesn't break or stretch oddly

### Test 10.3 — Safe Area Insets
- **Verify** CSS includes `env(safe-area-inset-*)` references
- **Verify** header has `pt-safe-top`, bottom nav has `pb-safe-bottom`

---

## Phase 11: Error States & Edge Cases

### Test 11.1 — Direct URL Access Without Auth
- Clear auth tokens from localStorage
- Navigate directly to `/expenses`
- **Expected:** Redirected to `/login`

### Test 11.2 — Review Page Without Expense UUID
- Navigate to `/review` (no `?expense=` param)
- **Expected:** Error state with "No expense UUID provided" message
- **Verify:** Back button works

### Test 11.3 — Review Page With Invalid UUID
- Navigate to `/review?expense=invalid-uuid-12345`
- **Expected:** Error state with "Expense not found" message
- **Verify:** Error icon, message, and retry/back button displayed

### Test 11.4 — Console Errors
- Open browser DevTools console
- Navigate through all pages
- **Verify:** No uncaught exceptions or React errors
- **Note:** Some network errors for backend calls are expected if backend is down

---

## Phase 12: IndexedDB Data Verification

### Test 12.1 — Expense Creation in IndexedDB
- After recording audio and confirming review:
- Open DevTools → Application → IndexedDB → PillarsVoiceOps
- **Verify** `expenses` table has entry with:
  - `device_uuid` (UUID format)
  - `employee_id` (matches logged-in user)
  - `audio_blob` (Blob data present)
  - `status` = `pending_sync` (after confirm)
  - `amount`, `vendor`, `category` (match form input)
  - `created_at` timestamp

### Test 12.2 — Corrections in IndexedDB
- Submit a review form (triggers diff engine if AI extraction existed)
- **Verify** `corrections` table entries if any field was modified from AI values

### Test 12.3 — Glossary in IndexedDB
- Use vendor autocomplete, select a suggestion
- **Verify** `entityGlossary` table: `usage_count` incremented, `last_used_at` updated

---

## Execution Order

| Priority | Phase | Description | Backend Required |
|----------|-------|-------------|-----------------|
| **P0** | Phase 0 | Fix backend bug | YES |
| **P0** | Phase 1 | Authentication | YES |
| **P1** | Phase 2 | Navigation & Layout | NO |
| **P1** | Phase 3 | Home Page | NO |
| **P1** | Phase 4 | Voice Recording | NO |
| **P1** | Phase 5 | Camera Capture | NO |
| **P1** | Phase 6 | Review Form | NO (IndexedDB only) |
| **P1** | Phase 7 | Expenses Page | NO |
| **P2** | Phase 8 | Sync Features | YES |
| **P1** | Phase 9 | Bilingual UI | NO |
| **P2** | Phase 10 | Responsive | NO |
| **P1** | Phase 11 | Error States | Partial |
| **P2** | Phase 12 | IndexedDB Verification | NO |

---

## Tools

All testing will be performed using **Playwright MCP browser tools**:
- `browser_navigate` — Navigate to URLs
- `browser_snapshot` — Capture page accessibility tree (verify text, structure)
- `browser_take_screenshot` — Visual verification
- `browser_click` — Click buttons, links, nav items
- `browser_fill_form` — Fill in PIN, form fields
- `browser_type` — Type into inputs
- `browser_press_key` — Keyboard interactions
- `browser_evaluate` — Inspect localStorage, IndexedDB, console
- `browser_resize` — Test responsive viewports
- `browser_console_messages` — Check for JS errors

---

## Critical Files

| File | Purpose |
|------|---------|
| `backend/app/routers/expenses.py` | **BUG FIX** — missing `request: Request` param |
| `src/App.tsx` | Route definitions |
| `src/pages/LoginPage.tsx` | PIN authentication UI |
| `src/pages/RecordPage.tsx` | Voice + Camera capture |
| `src/pages/ReviewPage.tsx` | Expense review form wrapper |
| `src/components/ReviewForm.tsx` | Review form with autocomplete |
| `src/pages/ExpensesPage.tsx` | Expense list display |
| `src/components/Header.tsx` | Sync status, badges, language switch |
| `src/components/BaseLayout.tsx` | Layout shell |
| `src/components/BottomNav.tsx` | Navigation tabs |
| `src/hooks/useVoiceRecorder.ts` | Voice recording logic |
| `src/hooks/useCameraCapture.ts` | Camera/image logic |
| `src/hooks/useSyncService.ts` | Offline sync engine |
| `src/hooks/useHealthPoller.ts` | Online/offline detection |
| `src/i18n/locales/ar.json` | Arabic translations |
| `src/i18n/locales/en.json` | English translations |
| `src/db/database.ts` | Dexie IndexedDB schema |
