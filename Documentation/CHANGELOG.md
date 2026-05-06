# Changelog — Pillars Voice Ops

All notable changes to this project are documented here.

---

## [Unreleased] — 2026-05-05 (session 2)

### Bug Fixes

#### False positive "Session expired" on expense re-send
- `src/services/syncService.ts`: `apiClient` now wraps `response.json()` in try/catch — non-JSON responses (HTML error pages from 502/504) threw `SyntaxError: Unexpected token '<'`, which contains "token" and was falsely matched as an auth error
- `src/utils/syncErrors.ts` (new): Extracted `getSyncErrorMessage` from `ExpensesPage.tsx` into a shared utility; removed the `r.includes('token')` check that caused JSON parse errors to appear as "Session expired"
- `src/pages/ExpensesPage.tsx`: Removed local `getSyncErrorMessage` definition; imports from `../utils/syncErrors`

#### Expense sync 500 — `currency` NOT NULL constraint violation
- Root cause: `LocalExpense.currency` is `string | null` in TypeScript; the `expenses.currency` DB column is `NOT NULL`; sending `null` on PUT produced `psycopg.errors.NotNullViolation`
- `src/services/syncService.ts`: Both `uploadExpense` and `updateExpenseOnServer` now send `expense.currency || 'EGP'` instead of raw `expense.currency`
- `backend/app/services/expense_service.py`: `update_expense()` now preserves existing currency on null: `metadata.currency or existing.currency or 'EGP'`

### Features

#### Sync error banner in ReviewForm
- `src/components/ReviewForm.tsx`: Orange warning banner below page title when expense has `failure_reason` and status is `error` or `permanently_failed` — shows human-readable message via shared `getSyncErrorMessage` utility
- New i18n keys added: `review.sync_error_label` (en: "Last upload failed:" / ar: "فشل الرفع الأخير:")

### Integration API Validation
- Tested end-to-end: Integration API key created, expense marked `completed` via admin `PATCH /admin/expenses/{id}/status`, full payload confirmed in `integration_test_output.json`
- Validated all payload fields: UUID, employee, vendor (Arabic), amount, currency, category, raw_transcription, ai_extracted, corrections_count, signed audio URL (200 OK, 122 KB)
- `backend/scripts/google_sheets_sync.py` dry-run confirmed correct row mapping from API payload

---

## [Unreleased] — 2026-05-05

### Bug Fixes

#### Critical: API startup crash fixed
- `backend/app/routers/integration.py`: Removed `@router.exception_handler(RateLimitExceeded)` — `APIRouter` does not support `exception_handler`; the app-level handler in `main.py` already covers this. Also removed unused `integration_limiter` import. This was crashing the API on every start.

#### Migration 007 downgrade fixed
- `backend/alembic/versions/007_integration_api_keys.py`: Wrapped `REVOKE` and `DROP ROLE` in `DO $$ ... EXCEPTION ... END $$` blocks so downgrade does not fail when `pillars_integration_ro` has grants in other databases (common in shared-cluster test environments).

#### Admin employee creation: PIN made optional
- `backend/app/schemas/admin_employee.py`: `EmployeeCreate.pin` changed from required to optional — the new email/password auth model does not require a PIN for account creation.
- `backend/app/services/admin_service.py`: `create_employee()` `pin` parameter made optional; PIN hash skipped when `None`; added email uniqueness check via new `email_is_taken()` method.
- `backend/app/repositories/auth.py`: Added `email_is_taken()` method for duplicate email detection on employee creation.

### Tests Fixed

#### Unit tests updated for migration 006 schema changes
- `backend/tests/unit/test_models.py`: Updated `test_employees_table_has_8_columns` — employee table now has 12 columns after migration 006 (added `email`, `password_hash`, `account_status`, `failed_login_count`). Updated `test_employee_column_types` — `pin_hash` is now nullable.

#### Integration tests: employee FK seeding
- `backend/tests/conftest.py`: Added `seeded_employee` fixture that creates a minimal `Employee` row required as FK target for `IntegrationApiKey.created_by`.
- `backend/tests/integration/test_integration_audit_log.py`, `test_integration_expense_get.py`, `test_integration_expenses_list.py`, `test_integration_rate_limit.py`: All `_seed_key()` helpers and inline key creations updated to use `seeded_employee.id` instead of hardcoded `created_by=1`.

#### Migration tests updated for current table count
- `backend/tests/integration/test_migrations.py`: Updated table count assertions from 8 to 11 — migrations 006 and 007 add `auth_tokens`, `webauthn_credentials`, and `integration_api_keys` tables.

#### Smoke tests updated to email/password auth
- `backend/tests/smoke/conftest.py`: Replaced `SMOKE_EMPLOYEE_PIN` / `SMOKE_ADMIN_PIN` env vars with `SMOKE_EMPLOYEE_EMAIL` / `SMOKE_EMPLOYEE_PASSWORD` / `SMOKE_ADMIN_EMAIL` / `SMOKE_ADMIN_PASSWORD`. Updated `employee_token` and `admin_token` fixtures to POST `{email, password}` instead of `{pin}`.
- `backend/tests/smoke/test_auth.py`: Rewrote all auth tests for email/password — replaced PIN 0000 with non-existent email `nonexistent-smoke-test@example.com` (using a real TLD so Pydantic's `EmailStr` validates it and the rate-limit counter increments).
- `backend/tests/smoke/test_admin.py`: Updated admin auth tests and duplicate employee test to use email instead of PIN fields.
- `backend/tests/smoke/test_infra.py`: Fixed `/docs` and `/redoc` tests — in production the SPA catch-all returns 200 for all unmatched routes; tests now check that FastAPI's Swagger/ReDoc HTML markers are absent from the response body rather than asserting status != 200.

---

## [Unreleased] — 2026-05-04

### Feature: Image-Only Expense Capture
- `POST /api/expenses` now accepts optional audio — image-only expenses sync without error
- `backend/app/services/expense_service.py`: `upload_expense()` audio parameter changed from required to optional; audio path set to `null` when no file provided
- `src/services/syncService.ts`: Removed hard throw when `audio_blob` is absent; audio is appended to FormData only when present
- `src/hooks/useSyncService.ts`: Removed early bail-out that marked no-audio expenses as `error` with `missing_audio_blob`
- `src/pages/RecordPage.tsx`: Added `useLiveQuery` to watch `image_blob` on the current draft; when an image is captured in the idle state, a "Review Expense" button appears so users can proceed without recording voice

### Feature: User-Friendly Sync Error Messages
- `src/pages/ExpensesPage.tsx`: Replaced raw `failure_reason` string in the expense card with a `getSyncErrorMessage()` helper that maps technical reasons to user-facing strings
  - Network / fetch errors → "Couldn't upload — check your connection and try again."
  - Auth / 401 errors → "Session expired — please log in again."
  - Server 5xx errors → "Server error — we'll retry automatically."
  - Anything else → "Upload failed — tap to retry."
- Error badge now uses orange warning style with an icon instead of plain gray text
- `src/components/ReviewForm.tsx`: Save now resets `failure_reason`, `retry_count`, and `backoff_until` — opening a stuck expense and saving gives it a clean retry
- New i18n keys added: `expenses.sync_error_no_connection`, `expenses.sync_error_auth`, `expenses.sync_error_server`, `expenses.sync_error_generic`, `expenses.retry_hint` (both `ar.json` and `en.json`)

### Feature: App Onboarding & Enhanced Login (Spec 002)

#### Authentication — Email + Password
- `backend/alembic/versions/006_email_password_auth.py`: Migration adds `email`, `password_hash`, `account_status`, `failed_login_count` columns to `employees`; creates `auth_tokens` and `webauthn_credentials` tables
- `backend/app/models/employee.py`: Updated with new auth fields
- `backend/app/services/auth.py`: Added `authenticate_by_email_password()` with account lockout after 10 failures, status-aware error responses (`pending_setup`, `locked`, `deactivated`, `active`)
- `backend/app/routers/auth.py`: Rewrote `POST /auth/login` to accept `{email, password}` instead of `{pin}`
- `backend/app/routers/admin/auth.py`: Updated admin login to accept `{email, password}`
- `src/pages/LoginPage.tsx`: Complete rewrite — email input, password with show/hide toggle, account-state error handling, offline detection, loading states
- `src/contexts/AuthContext.tsx`: Login signature changed from `(pin)` to `(email, password)`
- `src/services/authService.ts`: Added `loginWithEmail()`, `forgotPassword()`, `setupPassword()`, `resetPassword()`

#### New Frontend Pages
- `src/pages/ForgotPasswordPage.tsx`: Anti-enumeration forgot-password page; always shows "check inbox" regardless of outcome
- `src/pages/SetupPasswordPage.tsx`: Token-gated initial password setup; validates min 8 chars and match client-side
- `src/pages/ResetPasswordPage.tsx`: Token-gated password reset with same validation as setup page
- Routes added to `src/App.tsx`: `/forgot-password`, `/setup-password`, `/reset-password`
- `src/pages/LoginPage.tsx`: Reads `location.state.message` to show success messages from setup/reset flows

#### Onboarding Overlay
- `src/components/OnboardingOverlay.tsx`: Three-slide first-run walkthrough (Record, Review, Sync); skip/next/back navigation; dot indicators; `pillars-onboarding-done` localStorage flag
- `src/components/BiometricEnrollPrompt.tsx`: Post-onboarding biometric enrollment prompt; shows only when device supports WebAuthn; "Not now" dismissal stored in localStorage
- `src/components/ProtectedRoute.tsx`: Updated to render onboarding then biometric prompt before main content

#### WebAuthn Backend Infrastructure
- `backend/app/repositories/webauthn_repo.py`: CRUD for WebAuthn credentials
- `backend/app/services/webauthn_service.py`: Registration and authentication flows using `webauthn` library
- `backend/app/routers/webauthn.py`: Five endpoints — register/begin, register/complete, authenticate/begin, authenticate/complete, delete credential

#### Config & Infrastructure
- `backend/app/config.py`: All mail and WebAuthn settings are now optional with safe defaults; avoids startup crash when not configured
- `backend/requirements.txt`: Changed `py-webauthn` → `webauthn` (correct PyPI package name); added `fastapi-mail`
- `docker-compose.yml`: Removed optional env var block that was passing blank strings and causing Pydantic parse errors; added `./dist:/app/static:ro` volume for SPA serving
- `backend/app/main.py`: Added `StaticFiles` mount for `/assets` and catch-all SPA handler so FastAPI serves the React PWA directly (no Nginx container needed)

#### Production Accounts Migrated
- Existing PIN-only accounts updated with email + bcrypt password:
  - Admin: `admin@pillars.app` / `Admin2026!`
  - Employee: `employee@pillars.app` / `Employee2026!`

---

## [Unreleased] — 2026-05-03

### Documentation
- Completely rewrote `DOCUMENTATION.md` (v0.2.0) with corrected schemas, endpoints, config keys, and test patterns
- Created project constitution at `.specify/memory/constitution.md` (v1.0.0)

### Bug Fixes
- `useSyncService.ts`: Fixed race condition — `revertSyncingExpenses` now only reverts expenses that were actually attempted in the current sync cycle
- `expense_service.py`: Added file cleanup on upload failure — orphaned audio/image files are deleted if DB commit fails
- `ReviewForm.tsx`: `captureCorrections` failure no longer blocks expense confirmation — wrapped in try/catch with error logging
- `auth.py`: Fixed timezone-naive `datetime.now()` → `datetime.now(timezone.utc)` in log strings; fixed lazy logger initialization
- `App.tsx`: Wrapped app root in `ErrorBoundary` to catch and display unhandled React errors gracefully
- `ErrorBoundary.tsx`: Created new class component with reload button fallback UI

---

## [0.9.0] — 2026-05-03

### API Discrepancies Fixed

#### 1. Expense Upload Endpoint (CRITICAL)
**Problem**: Documentation showed JSON POST, actual implementation requires multipart form with file uploads.
**Fix**: Updated `API_QUICK_REFERENCE.md` to show correct multipart form with `audio_file` (required), `image_file` (optional), and `metadata` (JSON string in form field).

#### 2. Expense Categories Mismatch
**Problem**: Documentation listed wrong category names.
**Actual categories**: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other
**Fix**: Updated all documentation and `CLAUDE.md` runtime configuration table.

#### 3. Employee Login Response Format
**Problem**: Documentation showed nested `user` object; actual response is flattened.
**Actual response**: `{ "employee_id": 1, "employee_name": "Ahmed" }`
**Fix**: Updated login response examples in `API_QUICK_REFERENCE.md`.

#### 4. Client Config Endpoint Structure
**Problem**: Documentation showed nested keys; actual response is flattened.
**Fix**: Updated config endpoint docs to show flat response; added `default_language`, `default_theme` fields.

#### 5. Admin Password Validation
**Problem**: Documentation omitted minimum password length (6 characters).
**Fix**: Added password requirements to admin login documentation.

#### 6. Swagger Docs Not Exposed
**Problem**: Documentation referenced `/docs` and `/redoc` endpoints disabled in production.
**Fix**: Added note that Swagger docs are not exposed for security reasons.

#### 7. GET /api/expenses Not Available
**Problem**: Documentation implied a list endpoint existed; calling it returns 405.
**Fix**: Added "Protected Endpoints Reference" section noting that expense listing uses IndexedDB, not a server endpoint.

---

## [0.8.0] — 2026-04-14

### UX Improvements — Mobile Field Use Optimization

**Focus**: "Capture many, batch-review later" — fast record → minimal review for event coordinators using the app 60+ times/day outdoors in Egypt.

#### P0 — Critical

**Record Button Enlarged (RecordPage)**
- Enlarged hold-to-record button from 80×80px to 128×128px with larger mic icon (56×56px)
- Added shadow for depth perception in direct sunlight
- Button is now a prominent "panic button" sized for one-handed outdoor use

**Continue Recording After Max Duration (RecordPage)**
- When 2-minute max is reached, a "Continue Recording" button appears instead of an error
- Segments are concatenated via `new Blob([previousBlob, newSegment])` — ffmpeg normalization handles imperfect container joins
- Each continuation gets a fresh 2-minute window
- `maxDurationReached` flag added to `useVoiceRecorder` hook

#### P1 — High Priority

**Re-record Confirmation Dialog (RecordPage)**
- Re-record button now shows inline confirmation ("Delete & Re-record" / "Keep it") before destroying the current recording

**HomePage Record Button Prominence (HomePage)**
- Removed greeting text (no functional value)
- Record button enlarged to 72px tall, red background, shadow, rounded-2xl — visually dominates the page

**Permanently Failed Recovery Path (ExpensesPage)**
- Added help text: "Could not sync. Contact your admin or remove it."
- Added "Remove" button with inline delete confirmation

**Post-Confirm Navigation (ReviewForm/ReviewPage)**
- New AI draft → navigates to `/record` (tight capture loop)
- Editing existing expense → navigates to `/expenses`
- See also: sticky back header added (Issue #12)

**Sticky Back Header (ReviewForm)**
- Added sticky top header bar with back chevron (→ `/expenses`) and page title
- Arrow uses `rtl:rotate-180` for correct RTL direction in Arabic
- Added `review.back_to_expenses` translation key

#### P2 — Medium Priority

**Status Dots Enlarged**
- Status indicators enlarged from 8–10px to 12px on HomePage and ExpensesPage
- Online indicator in Header enlarged to 10px

**Record Tab as FAB in BottomNav**
- Record tab now renders as a red circle with white mic icon, slightly raised (`-translate-y-2`)
- Visually dominates the nav bar while other tabs remain as text + icon

**Logout Inline Confirmation (SettingsPage)**
- Replaced native `window.confirm()` with inline "Yes, Logout" / "Cancel" buttons

**Focus-Based Autocomplete (ReviewForm)**
- Vendor and project inputs now show top 5 suggestions on focus (not just while typing)
- Sorted by `usage_count` descending for immediate display of frequent entries

**Camera Section Spacing (RecordPage)**
- Tightened spacing from `mt-12 pt-8` to `mt-8 pt-6` — camera capture is now more discoverable

### Translation Keys Added

| Key | English |
|-----|---------|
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

---

## Architecture Notes

### Audio Blob Concatenation
The "Continue Recording" feature concatenates audio blobs from multiple MediaRecorder sessions. Each segment produces a WebM/Opus blob. When the user continues:
1. Current `audioBlob` is saved to `previousBlobRef`
2. New MediaRecorder session starts with fresh chunks
3. On stop: `new Blob([previousBlob, newSegment])`

This produces a technically imperfect WebM container, but ffmpeg's `16kHz mono WAV` normalization handles it correctly.

### Fast Capture Loop
```
Record → (auto-transcribe) → Review → (quick-confirm) → Record → ...
```
- Post-confirm for new drafts → `/record`
- Post-confirm for edits → `/expenses`
- Expenses list accessible anytime via bottom nav
- ReviewForm has sticky back header → always `/expenses`
