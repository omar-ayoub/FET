# Pillars Voice Ops — Comprehensive Manual Browser Test Plan

## Context

Full end-to-end manual browser testing of the Pillars Voice Ops PWA application.
The goal is to verify every user-facing feature, UI/UX element, and real-life user story
using the Playwright MCP browser tools against the running application.

**Application State:**
- Frontend: Running on `http://localhost:5173` (Vite dev server)
- Backend: Docker containers (`docker compose up -d`)
- Database: PostgreSQL 16 running healthy on Docker
- Branch: `009-review-edit-sync`

**Modules Implemented:**
- Module 1: Frontend PWA shell & i18n
- Module 2: Backend foundation & PostgreSQL schema
- Module 3: PIN authentication (full-stack)
- Module 4: Dexie.js offline store (IndexedDB)
- Module 5: Voice recorder
- Module 6: Camera capture & image compression
- Module 7: Audio normalization (ffmpeg)
- Module 8: AI transcription & extraction (OpenAI Whisper + GPT-4o-mini)
- Module 9: Review/Edit/Sync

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
- **Verify:** Pending sync badge (orange) when expenses await sync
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

### Test 4.4 — Audio Level Indicator (Voice Visualization)
- Press and hold to record, speak into the microphone
- **Verify:** 7 vertical bars appear between the recording button and the timer
- **Verify:** Bars animate **independently** — each represents a different frequency band
- **Verify:** Lower-frequency bars (voice fundamentals) respond more prominently to speech
- **Verify:** Bars are red (`bg-red-500`), each 5px wide with 3px gap
- **Verify:** When silent, bars shrink to minimum height (~4px)
- **Verify:** When speaking, bars grow proportionally (up to ~36px)
- **Verify:** Animation is smooth (60ms transition)

### Test 4.5 — Audio Playback
- After recording, click Play button
- **Expected:** Audio plays back
- **Verify:** Button toggles to Pause icon during playback
- Click Pause
- **Expected:** Playback stops

### Test 4.6 — Re-record
- Click "Re-record" button
- **Expected:** Returns to idle state
- **Verify:** Red record button reappears
- **Verify:** Previous recording is discarded
- **Verify:** Transcription state is reset (if any)

### Test 4.7 — Navigate to Review
- Record audio, then click "Review Expense"
- **Expected:** Navigates to `/review?expense=<uuid>`
- **Verify:** URL contains expense UUID parameter

---

## Phase 5: Record Page — Auto-Transcription

### Test 5.1 — Auto-Transcription (Online)
- With backend running, navigate to `/record`
- Record audio (speak in Arabic), release
- **Expected:** After entering review state, transcription triggers automatically
- **Verify:** Loading skeleton appears with "Transcribing your recording..." text
- **Verify:** Pulsing gray bars animate while processing
- **Verify:** After a few seconds, green success box appears with transcription text
- **Verify:** Transcription label ("Transcription" / "النسخة الصوتية") shown with green checkmark
- **Verify:** "Review Expense" button remains available during and after transcription

### Test 5.2 — Transcription Error Handling
- Record very short or silent audio
- **Expected:** If AI returns error, yellow warning banner appears
- **Verify:** Banner says "Could not transcribe. Tap 'Review Expense' to enter details manually."
- **Verify:** Actual error details shown below the main message
- **Verify:** "Review Expense" button is still enabled — user is NOT blocked

### Test 5.3 — Offline Transcription Deferral
- Stop the backend (`docker compose stop api`)
- Record audio, release
- **Expected:** Yellow banner: "You are offline. Transcription will be available when you reconnect."
- **Verify:** "Review Expense" button is available (user can still enter details manually)
- **Verify:** No error messages — this is an expected state

### Test 5.4 — Auto-Retry on Reconnect
- While in review state with offline banner showing (from Test 5.3):
- Start the backend (`docker compose start api`)
- **Expected:** After health poller detects reconnection (~30s or on visibility change), transcription auto-triggers
- **Verify:** Loading skeleton replaces offline banner
- **Verify:** Transcription result appears on success
- **Verify:** This only triggers once (no infinite retry loop)

### Test 5.5 — Re-record Resets Transcription
- After successful transcription, click "Re-record"
- Record new audio
- **Expected:** Previous transcription is cleared
- **Verify:** New transcription triggers on the new recording
- **Verify:** No stale transcription text visible

---

## Phase 6: Record Page — Camera Capture

### Test 6.1 — Camera Section Initial State
- On Record page, scroll to camera section
- **Verify:** "Take Photo" button visible
- **Verify:** "Choose from Gallery" button visible
- **Verify:** Both buttons >= 44px tap targets

### Test 6.2 — Take Photo
- Click "Take Photo"
- **Expected:** Camera opens (browser camera API)
- Take a photo
- **Expected:** Preview state with Confirm/Retake buttons
- **Verify:** Image preview displayed

### Test 6.3 — Confirm Photo
- Click "Confirm"
- **Expected:** Image saved, shows thumbnail with "Remove" option
- **Verify:** "Replace" button appears for taking new photo

### Test 6.4 — Remove Photo
- Click "Remove Photo" (red button)
- **Expected:** Returns to empty state
- **Verify:** Take Photo/Choose from Gallery buttons reappear

### Test 6.5 — Choose from Gallery
- Click "Choose from Gallery"
- **Expected:** File picker opens
- Select an image file
- **Verify:** Compression message shows briefly
- **Verify:** Image preview appears

---

## Phase 7: Review Page & Form

### Test 7.1 — Review Page Loading (New Draft)
- Navigate from Record page via "Review Expense" button
- **Verify:** Loading spinner appears briefly
- **Verify:** Review form renders with all fields
- **Verify:** Title says "Review Expense" (or Arabic equivalent)

### Test 7.2 — AI Pre-fill (After Transcription)
- Record audio → transcription succeeds → AI extraction succeeds → click "Review Expense"
- **Verify:** Amount field pre-filled with extracted amount
- **Verify:** Vendor field pre-filled with extracted vendor name
- **Verify:** Category dropdown pre-selected with extracted category
- **Verify:** Project and Notes pre-filled if AI returned them
- **Verify:** Raw transcription displayed in read-only block at top of form

### Test 7.3 — Review Form Fields
- **Verify** all form fields are present:
  - Amount (text input, decimal keyboard on mobile)
  - Vendor (text input with autocomplete)
  - Category (dropdown select)
  - Project (text input with autocomplete)
  - Notes (textarea)
- **Verify:** All inputs have labels (from i18n)
- **Verify:** All inputs >= 44px height
- **Verify:** Confirm button is DISABLED (amount and vendor required)

### Test 7.4 — Amount Input with Arabic Numeral Conversion
- Type Arabic-Indic numerals: `١٢٣`
- **Expected:** Automatically converted to Western: `123`
- **Verify:** Display shows `123` not `١٢٣`

### Test 7.5 — Category Dropdown
- Open category dropdown
- **Verify** all 8 categories listed:
  - Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other
- Select "Other"
- **Expected:** Custom category text input appears below
- **Verify:** Custom category input renders properly

### Test 7.6 — Form Validation
- Leave Amount and Vendor empty
- **Verify:** Confirm button is disabled (gray, cursor-not-allowed)
- **Verify:** Hint text "Amount and vendor are required" (or Arabic equivalent) shown
- Fill in Amount: `50.00`
- Fill in Vendor: `Starbucks`
- **Verify:** Confirm button becomes enabled (primary color, clickable)

### Test 7.7 — Confirm Expense
- Fill in Amount, Vendor, and optionally Category
- Click Confirm
- **Expected:** Navigates to `/expenses`
- **Verify:** Expense appears in the list with status `pending_sync`
- **Verify:** IndexedDB expense record updated with form values

### Test 7.8 — Cancel Button
- On Review page, click Cancel
- **Expected:** Navigates back (history.back)
- **Verify:** No data saved/changed

### Test 7.9 — Edit Mode (Existing Expense)
- From Expenses page, tap a `pending_sync` or `synced` expense
- **Verify:** Review form opens with title "Edit Expense" (not "Review Expense")
- **Verify:** Form fields pre-filled from the expense's **confirmed values** (not ai_extraction)
- **Verify:** If category was `other:custom_value`, dropdown shows "Other" and custom input shows `custom_value`
- Edit a field (e.g., change amount)
- Click Confirm
- **Expected:** Expense updated, status changes to `pending_sync`, navigates to `/expenses`

---

## Phase 8: Expenses Page

### Test 8.1 — Empty State
- Clear all expenses from IndexedDB (fresh state)
- Navigate to `/expenses`
- **Verify:** Empty state icon displayed
- **Verify:** "Expenses" heading shown
- **Verify:** "Coming Soon" text (placeholder message)

### Test 8.2 — Expense List with Data
- Create expenses through the Record → Review flow
- Navigate to `/expenses`
- **Verify:** Expenses listed newest-first (reverse chronological)
- **Verify:** Each card shows: Vendor, Category, Amount (formatted), Date
- **Verify:** Status badge colors:
  - `pending_sync`: orange border/background
  - `synced`: green with checkmark (✓)
  - `error`: yellow with warning icon (⚠)
  - `permanently_failed`: red with X icon (✗)

### Test 8.3 — Draft Expense Display (AI Extraction Fallback)
- Record audio → transcription + extraction succeeds → navigate to `/expenses` (WITHOUT confirming in ReviewForm)
- **Verify:** Expense card shows vendor from `ai_extraction` (not "Unknown")
- **Verify:** Amount shows extracted amount (not "-")
- **Verify:** Category shows extracted category
- **Verify:** Raw transcription text preview appears (2-line clamp) below vendor/category

### Test 8.4 — Confirmed Expense Display
- Confirm an expense through ReviewForm (filling in your own values)
- Navigate to `/expenses`
- **Verify:** Expense card shows YOUR confirmed values (not AI values)
- **Verify:** Transcription preview still shows if `raw_transcription` exists

### Test 8.5 — Clickable Expense Rows
- Tap on a `pending_sync` or `synced` expense
- **Expected:** Navigates to `/review?expense=<uuid>`
- **Verify:** Chevron icon (›) visible on the end side of editable rows
- **Verify:** Hover shows shadow effect, cursor is pointer
- **Verify:** Keyboard accessible: focus with Tab, activate with Enter or Space

### Test 8.6 — Non-clickable Failed Expenses
- If a `permanently_failed` expense exists in the list
- **Verify:** No chevron icon, no pointer cursor, no hover shadow
- **Verify:** Clicking does nothing (no navigation)
- **Verify:** Red "permanently failed" message shown

### Test 8.7 — Error Expense Details
- If an `error` status expense exists
- **Verify:** Failure reason text shown in a white/semi-transparent box below the card content

### Test 8.8 — Currency Formatting
- Create expense with amount `50.00` and no explicit currency
- **Verify:** Displays as `EGP 50.00` (default currency)

---

## Phase 9: Header Sync Features

### Test 9.1 — Online/Offline Indicator
- With backend running: **Verify** green dot + "Online" text
- Stop backend: **Verify** red dot + "Offline" text (after health poll detects)
- Start backend: **Verify** indicator returns to green

### Test 9.2 — Immediate Health Check on Load
- Refresh the page with backend running
- **Verify:** Online indicator appears quickly (immediate check on mount, not waiting 30s)

### Test 9.3 — Pending Sync Badge
- Create an expense (confirm through Review form)
- **Verify:** Orange badge appears in header showing pending count (e.g., "1 pending")

### Test 9.4 — Sync Now Button (POST — First Upload)
- With pending expenses and backend online
- Click "Sync Now"
- **Expected:** Sync triggers, expenses upload to backend via POST
- **Verify:** On success, pending badge decreases/disappears
- **Verify:** Expense status changes to `synced` (green) on Expenses page
- **Verify:** `synced_at` timestamp set on the expense in IndexedDB

### Test 9.5 — Sync Now Button (PUT — Update Previously Synced)
- Edit a synced expense (tap in Expenses → change a field → Confirm)
- **Verify:** Expense status changes back to `pending_sync`
- Click "Sync Now"
- **Expected:** Sync uses PUT `/api/expenses/{device_uuid}` (not POST)
- **Verify:** Expense returns to `synced` status

### Test 9.6 — Sync Failure Handling
- Create expense, then stop backend
- Click "Sync Now"
- **Expected:** Sync fails gracefully
- **Verify:** Expense status changes to `error` with failure reason
- **Verify:** `retry_count` incremented
- **Verify:** No crash or unhandled error

### Test 9.7 — Exponential Backoff
- Trigger multiple sync failures on the same expense
- **Verify:** `backoff_until` timestamp increases with each retry (30s, 60s, 120s, ... up to 300s)
- **Verify:** Expense is skipped during sync if `backoff_until` hasn't passed

### Test 9.8 — Permanent Failure After 10 Retries
- Simulate 10 sync failures on one expense
- **Verify:** Status changes to `permanently_failed` (red)
- **Verify:** Expense becomes non-clickable in the list

---

## Phase 10: Settings Page — Event Log

### Test 10.1 — Event Log Display
- Navigate to `/settings`
- **Verify:** Event log section visible with title "Event Log" (or Arabic equivalent)
- **Verify:** Log entries appear with timestamps, source labels, and messages

### Test 10.2 — Log Sources
- Perform various actions (record, sync, navigate) then check the log
- **Verify** entries from different sources are color-coded:
  - `health` — Backend connected/disconnected events
  - `record` — Auto-trigger decisions (online/offline/deferred)
  - `ai` — Request sent, response received, errors
  - `transcription` — Pipeline start/end, expense updates
  - `sync` — Sync start, per-expense upload/update, errors

### Test 10.3 — Log Levels
- **Verify:** Info entries shown in default styling
- **Verify:** Warning entries shown in yellow/amber styling
- **Verify:** Error entries shown in red styling

### Test 10.4 — Clear Logs
- Click "Clear Logs" button
- **Expected:** All log entries removed
- **Verify:** "No logs" empty state message appears

### Test 10.5 — Expandable Data
- Trigger a log entry with additional data (e.g., sync error with device UUID)
- **Verify:** Data object is expandable/visible as JSON

---

## Phase 11: Bilingual UI/UX Verification

### Test 11.1 — Arabic (RTL) Full Walkthrough
- Set language to Arabic
- Walk through entire flow: Login → Home → Record → Review → Expenses → Settings
- **Verify** on every page:
  - Text direction is RTL
  - Text alignment is right-aligned (text-start in RTL = right)
  - Padding uses logical properties (ps/pe not pl/pr)
  - No Arabic-Indic numerals (٠-٩) anywhere — all Western (0-9)
  - All translated strings render (no missing i18n keys showing as raw keys)

### Test 11.2 — English (LTR) Full Walkthrough
- Switch to English
- Repeat same flow
- **Verify** LTR layout, left-aligned text, English translations

### Test 11.3 — Language Persistence
- Set language to English, close browser tab, reopen
- **Expected:** English persists (from localStorage `pillars-lang`)

---

## Phase 12: Responsive & Mobile UX

### Test 12.1 — Mobile Viewport (375x812 — iPhone X)
- Resize browser to mobile dimensions
- **Verify:** All pages render without horizontal scroll
- **Verify:** Header and BottomNav don't overlap content
- **Verify:** Tap targets all >= 44x44px
- **Verify:** Forms are full-width and usable
- **Verify:** Expense cards are readable with truncated text (not overflowing)

### Test 12.2 — Desktop Viewport (1440x900)
- Resize to desktop
- **Verify:** Content is centered with max-width constraints
- **Verify:** Layout doesn't break or stretch oddly

### Test 12.3 — Safe Area Insets
- **Verify** CSS includes `env(safe-area-inset-*)` references
- **Verify** header has `pt-safe-top`, bottom nav has `pb-safe-bottom`

---

## Phase 13: Error States & Edge Cases

### Test 13.1 — Direct URL Access Without Auth
- Clear auth tokens from localStorage
- Navigate directly to `/expenses`
- **Expected:** Redirected to `/login`

### Test 13.2 — Review Page Without Expense UUID
- Navigate to `/review` (no `?expense=` param)
- **Expected:** Error state with "No expense UUID provided" message
- **Verify:** Back button works

### Test 13.3 — Review Page With Invalid UUID
- Navigate to `/review?expense=invalid-uuid-12345`
- **Expected:** Error state with "Expense not found" message
- **Verify:** Error icon, message, and retry/back button displayed

### Test 13.4 — Draft Reuse (No Orphan Drafts)
- Navigate to `/record` (creates or reuses a draft expense)
- Navigate away without recording
- Navigate back to `/record`
- **Verify:** Same draft is reused (not a new one created)
- **Verify:** Check IndexedDB — only one empty draft per employee

### Test 13.5 — Console Errors
- Open browser DevTools console
- Navigate through all pages
- **Verify:** No uncaught exceptions or React errors
- **Note:** Some network errors for backend calls are expected if backend is down

---

## Phase 14: IndexedDB Data Verification

### Test 14.1 — Expense Creation in IndexedDB
- After recording audio and confirming review:
- Open DevTools → Application → IndexedDB → PillarsVoiceOps
- **Verify** `expenses` table has entry with:
  - `device_uuid` (UUID format)
  - `employee_id` (matches logged-in user)
  - `audio_blob` (Blob data present)
  - `audio_mime_type` (e.g., `audio/webm;codecs=opus`)
  - `status` = `pending_sync` (after confirm)
  - `amount`, `vendor`, `category` (match form input)
  - `raw_transcription` (if transcription succeeded)
  - `ai_extraction` (JSON object with amount, vendor, category, project, notes)
  - `created_at` timestamp
  - `retry_count` = 0

### Test 14.2 — Synced Expense in IndexedDB
- After successful sync:
- **Verify** expense has:
  - `status` = `synced`
  - `synced_at` (Date object, not null)

### Test 14.3 — Corrections in IndexedDB
- Submit a review form where you changed AI-extracted values (e.g., change vendor from AI value)
- **Verify** `corrections` table entries with:
  - `field_name` (e.g., "vendor")
  - `ai_value` (what AI extracted)
  - `human_value` (what user entered)
  - `frequency` count

### Test 14.4 — Glossary in IndexedDB
- Use vendor autocomplete, select a suggestion
- **Verify** `entityGlossary` table: `usage_count` incremented, `last_used_at` updated

---

## Phase 15: End-to-End Happy Path

### Test 15.1 — Complete Voice Expense Flow
1. Login with valid PIN
2. Navigate to `/record`
3. Hold to record Arabic speech (e.g., "اشتريت قهوة من ستاربكس بخمسين جنيه")
4. Release — see loading skeleton, then transcription text
5. Click "Review Expense"
6. **Verify:** Form pre-filled with AI-extracted values (amount ~50, vendor ~Starbucks, category ~Food & Beverage)
7. Adjust any values if needed
8. Click Confirm
9. Navigate to `/expenses` — see expense card with your values, orange `pending_sync` status
10. Click "Sync Now" in header
11. **Verify:** Expense turns green (`synced`)
12. Tap the synced expense — edit amount to 55
13. Confirm — returns to `pending_sync`
14. Sync again — returns to `synced`

### Test 15.2 — Offline-First Flow
1. Login, stop backend
2. Record audio
3. **Verify:** Offline banner appears (no transcription attempt)
4. Click "Review Expense" — fill in manually
5. Confirm — expense is `pending_sync`
6. Click "Sync Now" — fails gracefully, expense becomes `error`
7. Start backend
8. Click "Sync Now" again — expense syncs successfully, becomes `synced`

---

## Execution Order

| Priority | Phase | Description | Backend Required |
|----------|-------|-------------|-----------------|
| **P0** | Phase 1 | Authentication | YES |
| **P1** | Phase 2 | Navigation & Layout | NO |
| **P1** | Phase 3 | Home Page | NO |
| **P1** | Phase 4 | Voice Recording + Indicator | NO |
| **P1** | Phase 5 | Auto-Transcription | YES |
| **P1** | Phase 6 | Camera Capture | NO |
| **P1** | Phase 7 | Review Form (new + edit) | NO (IndexedDB only) |
| **P1** | Phase 8 | Expenses Page | NO |
| **P2** | Phase 9 | Sync Features (POST + PUT) | YES |
| **P1** | Phase 10 | Settings / Event Log | NO |
| **P1** | Phase 11 | Bilingual UI | NO |
| **P2** | Phase 12 | Responsive | NO |
| **P1** | Phase 13 | Error States | Partial |
| **P2** | Phase 14 | IndexedDB Verification | NO |
| **P0** | Phase 15 | End-to-End Happy Path | YES |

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
| `src/App.tsx` | Route definitions |
| `src/pages/RecordPage.tsx` | Voice recording + transcription UI + offline handling |
| `src/pages/ReviewPage.tsx` | Expense review form wrapper |
| `src/pages/ExpensesPage.tsx` | Expense list with ai_extraction fallback |
| `src/pages/SettingsPage.tsx` | Event log viewer |
| `src/components/ReviewForm.tsx` | Review form with edit mode + autocomplete |
| `src/components/AudioLevelIndicator.tsx` | 7-band voice frequency visualizer |
| `src/components/CameraCapture.tsx` | Camera/gallery image capture |
| `src/components/Header.tsx` | Sync status, badges, language switch |
| `src/components/BaseLayout.tsx` | Layout shell |
| `src/components/BottomNav.tsx` | Navigation tabs |
| `src/hooks/useVoiceRecorder.ts` | Voice recording + Web Audio frequency analysis |
| `src/hooks/useTranscription.ts` | Transcription state + category mapping |
| `src/hooks/useSyncService.ts` | Offline sync engine (POST vs PUT) |
| `src/hooks/useHealthPoller.ts` | Online/offline detection |
| `src/hooks/useCameraCapture.ts` | Camera/image logic |
| `src/services/aiService.ts` | AI processing API client |
| `src/services/syncService.ts` | Sync API calls (upload + update) |
| `src/services/logger.ts` | In-memory event logger |
| `src/db/status-machine.ts` | Expense status transitions |
| `src/db/types.ts` | LocalExpense type with ai_extraction |
| `src/i18n/locales/ar.json` | Arabic translations |
| `src/i18n/locales/en.json` | English translations |
| `backend/app/services/ai_service.py` | Three-phase pipeline: normalize → transcribe → extract |
| `backend/app/services/audio.py` | ffmpeg normalization service |
| `backend/app/routers/expenses.py` | POST + PUT expense endpoints |
| `backend/app/routers/ai.py` | AI processing endpoint |
