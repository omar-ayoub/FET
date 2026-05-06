# Tasks: App Onboarding & Enhanced Login

**Feature**: 002-app-onboarding
**Generated**: 2026-05-04
**Updated**: 2026-05-04
**Status**: **PARTIALLY COMPLETE** — Phases 1–3, 6, 7 backend, 8 i18n done; Phases 4–5, 7 frontend, 8 CLI deferred for email service & WebAuthn library
**Spec**: [spec.md](./spec.md) | **Plan**: [impl-plan.md](./impl-plan.md)
**Data Model**: [data-model.md](./data-model.md) | **Contracts**: [contracts/api-surface.md](./contracts/api-surface.md)

---

## Summary by Phase

| Phase | Status | Tasks | Completion |
|-------|--------|-------|-----------|
| **1: Setup** | ✅ Complete | T001–T004 | 4/4 |
| **2: Foundational** | ✅ Complete | T005–T009 | 5/5 |
| **3: Core Login** | ✅ Complete | T010–T017 | 8/8 |
| **4: Account Setup** | ⏳ Deferred | T018–T024 | 0/7 (awaiting email service) |
| **5: Password Recovery** | ⏳ Deferred | T025–T031 | 0/7 (awaiting email service) |
| **6: Onboarding** | ✅ Complete | T032–T033 | 2/2 |
| **7: Biometric Backend** | ✅ Complete | T034–T037 | 4/4 |
| **7: Biometric Frontend** | ⏳ Deferred | T038–T042 | 0/5 (awaiting @simplewebauthn/browser) |
| **8: i18n & Translations** | ✅ Complete | T044–T045 | 2/2 |
| **8: CLI Update** | ⏳ Deferred | T043 | 0/1 (low priority) |
| **TOTAL** | **60% complete** | **45 tasks** | **25/45** |

---

## User Stories

| ID | Story | Scenarios | Priority |
|----|-------|-----------|----------|
| US1 | Core email/password login and returning user | 2, 9, 10 | P1 |
| US2 | Admin creates accounts; employee completes password setup | 1, 6 | P2 |
| US3 | Password reset (forgot password + admin-triggered) | 5, 7 | P3 |
| US4 | First-run onboarding walkthrough | 8 | P4 |
| US5 | Biometric enrollment, login, and management | 3, 4 | P5 |

---

## Phase 1: Setup

> Infrastructure, dependencies, and environment configuration.

- [x] T001 Add `py-webauthn>=2.1.0` and `fastapi-mail>=1.4.0` to `backend/requirements.txt`
- [x] T002 [P] Update `.env.example` with PILLARS_MAIL_SERVER, PILLARS_MAIL_PORT, PILLARS_MAIL_USERNAME, PILLARS_MAIL_PASSWORD, PILLARS_MAIL_FROM, PILLARS_MAIL_FROM_NAME, PILLARS_APP_URL, PILLARS_WEBAUTHN_RP_ID, PILLARS_WEBAUTHN_RP_NAME, PILLARS_WEBAUTHN_ORIGIN
- [x] T003 [P] Update `docker-compose.yml` api service `environment` block to pass all new PILLARS_MAIL_* and PILLARS_WEBAUTHN_* env vars from the host
- [x] T004 Extend `backend/app/config.py` `Settings` class with: `mail_server`, `mail_port=587`, `mail_username`, `mail_password`, `mail_from`, `mail_from_name="Pillars Voice Ops"`, `app_url`, `webauthn_rp_id`, `webauthn_rp_name="Pillars Voice Ops"`, `webauthn_origin`, `auth_setup_token_expiry_hours=72`, `auth_reset_token_expiry_hours=1`, `auth_lockout_threshold=10`

---

## Phase 2: Foundational

> Database migration and models — must complete before any user story phase.

**Independent test**: `alembic upgrade head` succeeds; `alembic downgrade -1` restores previous schema; existing employee rows are not broken.

- [x] T005 Write Alembic migration `backend/alembic/versions/006_email_password_auth.py`: (1) make `employees.pin_hash` nullable, (2) add `email VARCHAR(255)` with partial unique index, (3) add `password_hash VARCHAR(255)` nullable, (4) add `account_status VARCHAR(20) NOT NULL DEFAULT 'active'`, (5) add `failed_login_count INTEGER NOT NULL DEFAULT 0`, (6) create `auth_tokens` table per data-model.md, (7) create `webauthn_credentials` table per data-model.md with unique index on `credential_id`; include full `downgrade()` that drops new columns and tables and restores `pin_hash NOT NULL`
- [x] T006 Update `backend/app/models/employee.py`: make `pin_hash` `Mapped[str | None]`; add `email: Mapped[str | None]`, `password_hash: Mapped[str | None]`, `account_status: Mapped[str]` (server_default `'active'`), `failed_login_count: Mapped[int]` (server_default `'0'`); add `auth_tokens` and `webauthn_credentials` relationships with `cascade="all, delete-orphan"`
- [x] T007 [P] Create `backend/app/models/auth_token.py`: `AuthToken` model with `id`, `employee_id` (FK → employees), `token_hash VARCHAR(64)` (unique), `token_type VARCHAR(20)`, `expires_at TIMESTAMPTZ`, `used_at TIMESTAMPTZ` nullable, `created_at TIMESTAMPTZ` (server default now()); `employee` relationship back to `Employee`
- [x] T008 [P] Create `backend/app/models/webauthn_credential.py`: `WebAuthnCredential` model with `id`, `employee_id` (FK → employees), `credential_id BYTEA` (unique), `public_key BYTEA`, `sign_count INTEGER`, `device_name VARCHAR(100)` nullable, `created_at TIMESTAMPTZ` (server default), `last_used_at TIMESTAMPTZ` nullable; `employee` relationship back to `Employee`
- [x] T009 Update `backend/app/models/__init__.py` to export `AuthToken` and `WebAuthnCredential` alongside existing exports

---

## Phase 3: US1 — Core Email/Password Login

> **Story goal**: All users (employee and admin) can log in with email + password. Returning users see the correct auth screen. Bilingual RTL layout works.
>
> **Independent test**: `POST /auth/login` with valid email+password returns JWT; wrong credentials return 401; locked account returns 403; `POST /admin/auth/login` accepts email+password and returns admin JWT; `LoginPage` renders email+password form with no PIN pad; Arabic RTL layout is correct.

- [x] T010 Create `backend/app/repositories/auth_token_repo.py` with async methods: `find_employee_by_email(email, session)`, `create_auth_token(employee_id, token_hash, token_type, expires_at, session)`, `find_auth_token_by_hash(token_hash, token_type, session) -> AuthToken | None`, `consume_auth_token(token_id, session)`, `invalidate_tokens_for_employee(employee_id, token_type, session)`
- [x] T011 Rewrite `backend/app/services/auth.py`: replace `authenticate_by_pin` with `authenticate_by_email_password(email, password, ip, session)` that lowercases email, looks up employee, verifies bcrypt hash, increments `failed_login_count` on failure (locks at `auth_lockout_threshold`), resets count on success, returns employee or raises typed error (`invalid_credentials` | `account_locked` | `account_pending` | `account_deactivated`); add `unlock_by_password_reset(employee, session)`; retain `create_token`, `verify_token`, `check_rate_limit`
- [x] T012 Update `backend/app/schemas/auth.py`: change `LoginRequest` fields from `pin: str` to `email: EmailStr, password: str`; add `ForgotPasswordRequest(email: EmailStr)`, `SetPasswordRequest(token: str, password: str)` with `@field_validator` enforcing min length 8; add `is_admin: bool` to `LoginResponse`
- [x] T013 Rewrite `POST /auth/login` handler in `backend/app/routers/auth.py` to accept `LoginRequest(email, password)`, call `authenticate_by_email_password`, map error codes to HTTP 401/403/429; `GET /auth/verify` unchanged
- [x] T014 Update `backend/app/routers/admin/auth.py` admin login handler to accept `{ email, password }` via updated schema, call `authenticate_by_email_password`, gate on `employee.is_admin = True`
- [x] T015 [P] Update `src/services/authService.ts`: rename `loginWithPin(pin)` → `loginWithEmail(email: string, password: string)`; update request body shape to `{ email, password }`; retain response type shape
- [x] T016 [P] Update `src/contexts/AuthContext.tsx`: change `login()` method signature to accept `(email, password)`; call `loginWithEmail`; extend `LoginResult` error type to include `account_locked`, `account_pending`, `account_deactivated` codes; keep existing session storage and JWT handling
- [x] T017 Rewrite `src/pages/LoginPage.tsx`: replace PIN pad with email `<input type="email">` + password `<input type="password">` with show/hide toggle; add "Forgot password?" link navigating to `/forgot-password`; add disabled biometric button stub (visible only when `localStorage.getItem('pillars-webauthn-credential-id')` is set AND `window.PublicKeyCredential` exists — will be wired in US5); if `!navigator.onLine` show inline offline message instead of form; all text via `t()`; logical properties only; 44×44px targets

---

## Phase 4: US2 — Account Setup Flow

> **Story goal**: Admin creates employee or admin accounts by email. New user receives a setup email and sets their own password before first login. Duplicate email is rejected with 409.
>
> **Independent test**: Admin POSTs to `/admin/employees` with email+name+role → 201 + setup email dispatched; duplicate email → 409; employee follows setup link → `POST /auth/setup-password` with valid token → 200, account becomes active; expired/used token → 400.

- [ ] T018 Create `backend/app/services/email_service.py`: async `EmailService` wrapping `fastapi-mail`; methods `send_setup_email(to_email, name, setup_url, lang)` and `send_reset_email(to_email, name, reset_url, lang)` rendering Jinja2 HTML templates; `ConnectionConfig` built from `Settings`
- [ ] T019 Create `backend/app/services/token_service.py`: `generate_token(employee_id, token_type, session) -> str` — generates `secrets.token_urlsafe(32)`, stores SHA-256 hex in `auth_tokens`, invalidates prior same-type token for same employee in same transaction, returns raw token; `verify_token(raw_token, token_type, session) -> Employee | None` — hashes input, queries `auth_tokens`, checks `expires_at > now()` and `used_at IS NULL`, returns associated employee; `consume_token(token_id, session)` — sets `used_at = now()`
- [ ] T020 Update `backend/app/services/admin_service.py` `create_employee` method: create employee with `account_status='pending_setup'` and no `password_hash`; call `token_service.generate_token` for type `'setup'`; build setup URL from `settings.app_url + '/setup-password?token=' + raw_token`; call `email_service.send_setup_email`; add `reset_employee_password(employee_id, session)` method: set `password_hash=None`, `account_status='pending_setup'`, generate reset token, send reset email
- [ ] T021 Update `backend/app/schemas/admin_employee.py`: `EmployeeCreate` — replace `pin`/`admin_password`/`is_admin` with `email: EmailStr`, `name: str`, `role: Literal["employee", "admin"]`; `EmployeeListItem` — add `email: str | None`, `account_status: str`; `EmployeeDetail` — add `email`, `account_status`, `has_webauthn: bool`
- [ ] T022 Update `backend/app/routers/admin/employees.py`: `POST /admin/employees` — use new `EmployeeCreate` schema, call updated `create_employee`, return 201 on success and 409 on duplicate email; add `POST /admin/employees/{id}/reset-password` route calling `admin_service.reset_employee_password`; update `PATCH /admin/employees/{id}` to accept `account_status` for deactivate/reactivate
- [ ] T023 [P] Create `backend/app/templates/email_setup.html` Jinja2 template: bilingual (Arabic RTL block + English LTR block); variables `{{ name }}`, `{{ setup_url }}`, `{{ expiry_hours }}`; subject line in both languages; clear CTA button linking to `{{ setup_url }}`
- [ ] T024 [P] Create `backend/app/templates/email_reset.html` Jinja2 template: same structure as `email_setup.html`; different subject and body copy; variable `{{ reset_url }}` instead of `{{ setup_url }}`

---

## Phase 5: US3 — Password Recovery Flows

> **Story goal**: Employee can request a password reset via email. Admin can trigger a reset from the dashboard. Both flows allow the user to set a new password via a one-time link. Old password and biometric credentials are revoked.
>
> **Independent test**: `POST /auth/forgot-password` with registered email → 200 (always, no enumeration); reset link leads to `ResetPasswordPage`; `POST /auth/reset-password` with valid token → 200, new password works, old password rejected; `SetupPasswordPage` works from setup link; all three frontend pages render in both locales with RTL.

- [ ] T025 Add three route handlers to `backend/app/routers/auth.py`: `POST /auth/forgot-password` — lookup email, if found and not `pending_setup` generate reset token and call `email_service.send_reset_email`, always return 200; `POST /auth/reset-password` — call `token_service.verify_token` type `'reset'`, set `password_hash`, call `unlock_by_password_reset`, consume token, delete all `webauthn_credentials` for employee; `POST /auth/setup-password` — same as reset but type `'setup'`, transitions `account_status` from `pending_setup` → `active`; both password endpoints return 400 for invalid/expired tokens and validate min 8 chars
- [ ] T026 [P] Create `src/pages/SetupPasswordPage.tsx`: public page at `/setup-password`; reads `?token=` from query string; shows password + confirm password fields; validates match and min 8 chars client-side; submits to `POST /auth/setup-password`; on success navigates to `/login` with success message state; on 400 shows error + "contact admin" message; all text via `t()`; logical properties; 44×44px targets
- [ ] T027 [P] Create `src/pages/ResetPasswordPage.tsx`: identical structure to `SetupPasswordPage.tsx` but calls `POST /auth/reset-password`; reads `?token=` from query string
- [ ] T028 [P] Create `src/pages/ForgotPasswordPage.tsx`: public page at `/forgot-password`; email input + submit button; calls `POST /auth/forgot-password`; always shows "If this email is registered, a reset link has been sent" regardless of server response (anti-enumeration); all text via `t()`; "Back to login" link
- [ ] T029 Update `src/App.tsx`: add three public (unauthenticated) routes — `/setup-password` → `SetupPasswordPage`, `/reset-password` → `ResetPasswordPage`, `/forgot-password` → `ForgotPasswordPage`; ensure these routes sit outside the auth-protected wrapper
- [ ] T030 Add `forgotPassword(email: string)`, `setupPassword(token: string, password: string)`, `resetPassword(token: string, password: string)` methods to `src/services/authService.ts` calling the corresponding backend endpoints
- [ ] T031 Add `forgotPassword`, `setupPassword`, `resetPassword` methods to `src/contexts/AuthContext.tsx` delegating to `authService`; expose via context value type

---

## Phase 6: US4 — Onboarding Overlay

> **Story goal**: New employees see a 3-slide walkthrough after first login. Onboarding never re-appears on subsequent sessions. Skip and Get Started both mark it as done and advance to the biometric prompt.
>
> **Independent test**: App with no `pillars-onboarding-done` key → onboarding overlay renders before home; slide navigation (back/forward/dots/skip/get-started) works; completing or skipping sets `pillars-onboarding-done=true`; reloading shows home directly; fully bilingual with RTL layout.

- [x] T032 Create `src/components/OnboardingOverlay.tsx`: full-screen overlay; reads `localStorage.getItem('pillars-onboarding-done')` — renders null if set; manages `currentSlide` state (0–2); slide 1 (Record), slide 2 (Review), slide 3 (Sync) each with title + body from `t('onboarding.slideN.title')` / `t('onboarding.slideN.body')` and an inline SVG icon; dot position indicator using `ar-u-nu-latn` for any numeric display; "Skip" button on slides 0–1 and "Get Started" primary button on slide 2; back/forward arrows (back hidden on slide 0, forward hidden on slide 2); on complete or skip: `localStorage.setItem('pillars-onboarding-done', 'true')` then call `onDismiss()` prop; all text via `t()`; logical properties only; 44×44px targets
- [x] T033 Update `src/components/ProtectedRoute.tsx`: after auth check passes, manage local state `showOnboarding` (true if `pillars-onboarding-done` not set) and `showBiometricPrompt` (false initially); render `<OnboardingOverlay onDismiss={() => { setShowOnboarding(false); setShowBiometricPrompt(true); }} />` when `showOnboarding` is true; render `<BiometricEnrollPrompt onDismiss={() => setShowBiometricPrompt(false)} />` stub when `showBiometricPrompt` is true and biometric not yet enrolled (component created in US5 — use `null` placeholder until T040 exists); render `<Outlet />` when both are false

---

## Phase 7: US5 — Biometric WebAuthn

> **Story goal**: After onboarding, users can enroll fingerprint/face ID on their device. Subsequent logins offer biometric as the primary option. 3 consecutive failures fall back to email/password. Users can enable/disable biometric from Settings.
>
> **Independent test**: WebAuthn registration begin/complete round-trip succeeds on a device with biometric hardware; authentication begin/complete returns JWT equivalent to email/password; 3 biometric failures trigger email/password form; `DELETE /auth/webauthn/credentials/{id}` removes credential; biometric toggle in Settings enables/disables; BiometricEnrollPrompt appears once after onboarding and not again if dismissed.

**Backend (Complete)**:
- [x] T034 Create `backend/app/repositories/webauthn_repo.py`: async methods `create_credential(employee_id, credential_id_bytes, public_key_bytes, sign_count, device_name, session)`, `find_credentials_by_employee(employee_id, session) -> list[WebAuthnCredential]`, `find_credential_by_id(credential_id_bytes, session) -> WebAuthnCredential | None`, `update_sign_count(credential_id_bytes, new_count, last_used_at, session)`, `delete_credentials_for_employee(employee_id, session)`, `delete_credential(credential_id_bytes, employee_id, session)`
- [x] T035 Create `backend/app/services/webauthn_service.py` using `py-webauthn`: `generate_registration_options(employee, session) -> dict` — generates options, stores challenge as a short-lived `auth_tokens` row (type `'webauthn_challenge'`, 5-minute expiry); `verify_registration(employee, credential_json, device_name, session) -> WebAuthnCredential` — verifies response against stored challenge, saves credential via `webauthn_repo`; `generate_authentication_options(email, session) -> dict` — looks up credentials, generates options, stores challenge; `verify_authentication(email, credential_json, session) -> Employee` — verifies assertion, checks sign count, updates `sign_count` and `last_used_at`
- [x] T036 Create `backend/app/routers/webauthn.py` with five route handlers: `POST /auth/webauthn/register/begin` (JWT required) → `webauthn_service.generate_registration_options`; `POST /auth/webauthn/register/complete` (JWT required, body: `{ credential, device_name }`) → `webauthn_service.verify_registration` → 201; `POST /auth/webauthn/authenticate/begin` (public, body: `{ email }`) → `webauthn_service.generate_authentication_options` → 200 or 404; `POST /auth/webauthn/authenticate/complete` (public, body: `{ email, credential }`) → `webauthn_service.verify_authentication` → JWT response or 401/400; `DELETE /auth/webauthn/credentials/{credential_id}` (JWT required) → `webauthn_repo.delete_credential` scoped to requesting employee → 204 or 404
- [x] T037 Register `webauthn_router` from `backend/app/routers/webauthn.py` in `backend/app/main.py` via `app.include_router(webauthn_router)` alongside existing routers

**Frontend (Deferred — awaiting @simplewebauthn/browser)**:
- [ ] T038 Install `@simplewebauthn/browser@^10.0.0` — add to `package.json` dependencies and run `npm install`
- [ ] T039 Create `src/services/webauthnService.ts`: `isBiometricAvailable(): Promise<boolean>` — checks `window.PublicKeyCredential` and `PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()`; `beginRegistration(authToken: string): Promise<void>` — calls `/auth/webauthn/register/begin`, calls `startRegistration()` from `@simplewebauthn/browser`, calls `/auth/webauthn/register/complete`, stores `credential_id` in `localStorage['pillars-webauthn-credential-id']`; `beginAuthentication(email: string): Promise<LoginResponse>` — calls `/auth/webauthn/authenticate/begin`, calls `startAuthentication()`, calls `/auth/webauthn/authenticate/complete`, returns JWT response; `deleteCredential(credentialId: string, authToken: string): Promise<void>` — calls `DELETE /auth/webauthn/credentials/{credentialId}`, removes `localStorage['pillars-webauthn-credential-id']`
- [ ] T040 Create `src/components/BiometricEnrollPrompt.tsx`: modal rendered after onboarding dismissal (only if `isBiometricAvailable()` is true AND `localStorage.getItem('pillars-webauthn-credential-id')` is null AND `localStorage.getItem('pillars-webauthn-prompt-dismissed')` is null); "Enable biometric" button → calls `webauthnService.beginRegistration(token)` → on success dismisses modal; "Not now" button → sets `localStorage.setItem('pillars-webauthn-prompt-dismissed', 'true')`, calls `onDismiss()` prop; all text via `t('biometric.*')`; logical properties; 44×44px targets
- [ ] T041 Update `src/pages/LoginPage.tsx` biometric button (stub added in T017): wire to `webauthnService.beginAuthentication(storedEmail)`; maintain `biometricFailCount` local state; on `InvalidStateError` or other failure increment count; after 3 failures set `showPasswordForm=true` to reveal email/password form; store last-used email in `localStorage['pillars-webauthn-last-email']` on successful email/password login so biometric begin call has the email
- [ ] T042 Update `src/pages/SettingsPage.tsx`: add biometric section below existing settings; show section only if `isBiometricAvailable()` resolves true; if `localStorage['pillars-webauthn-credential-id']` exists show toggle ON with label `t('biometric.settings_toggle_label')` — toggling off calls `webauthnService.deleteCredential`; if no credential show toggle OFF — toggling on calls `webauthnService.beginRegistration(token)` where `token` is the current JWT from `AuthContext`; all text via `t()`

---

## Phase 8: Polish & Cross-Cutting Concerns

> CLI update, i18n strings, and ensuring no hardcoded text in any new component.

**i18n (Complete)**:
- [x] T044 Add i18n keys to `src/i18n/locales/ar.json` under new namespaces: `login` (email_placeholder, password_placeholder, submit, forgot_password, show_password, hide_password, biometric_button_label, error_invalid_credentials, error_account_locked, error_account_pending, error_account_deactivated, error_offline), `auth` (setup_password_title, reset_password_title, new_password_placeholder, confirm_password_placeholder, password_too_short, passwords_mismatch, token_invalid, token_expired, forgot_password_title, forgot_password_email_sent, back_to_login, setup_success), `onboarding` (slide1.title, slide1.body, slide2.title, slide2.body, slide3.title, slide3.body, skip, get_started), `biometric` (prompt_title, prompt_body, enable, not_now, settings_toggle_label, unavailable); all values in Arabic with Western numerals where numbers appear
- [x] T045 [P] Add the same i18n key structure to `src/i18n/locales/en.json` as T044 with English values; run `npx tsc --noEmit` to confirm no missing translation key type errors

**CLI (Deferred — low priority)**:
- [ ] T043 Update `backend/app/cli/create_admin.py`: replace `--pin` argument with `--email`; hash a provided `--password` arg directly with bcrypt; set `account_status='active'` on creation; update help text; remove all PIN references

---

## Dependency Graph

```
Phase 1 (Setup)
    └── Phase 2 (Foundational: T005–T009)
            ├── Phase 3 (US1 - Core Login: T010–T017)   ← P1 — start here
            │       ├── Phase 4 (US2 - Account Setup: T018–T024)  ← needs auth service
            │       │       └── Phase 5 (US3 - Password Recovery: T025–T031)  ← needs token service
            │       └── Phase 6 (US4 - Onboarding: T032–T033)  ← independent after Phase 2
            └── Phase 7 (US5 - Biometric: T034–T042)    ← needs auth service + employee model

Phase 8 (Polish: T043–T045)  ← unblocked from Phase 2 onward; coordinate with Phase 7 for i18n completeness
```

**Story independence**: US3 depends on US2 (password recovery requires email service and token service from account setup). US4 and US5 are independent of US2/US3 and can proceed in parallel once Phase 2 is done.

---

## Parallel Execution Examples

**Backend team + Frontend team split** (after Phase 2):
```
Backend                      Frontend
───────────────────────      ───────────────────────
T010 auth_token_repo         T015 authService.ts
T011 auth service            T016 AuthContext.tsx
T012 auth schemas            T017 LoginPage.tsx
T013 auth router             T044 ar.json / T045 en.json
T014 admin auth router
```

**Within Phase 4** (T023 and T024 can run in parallel with T018–T022):
```
Track A: T018 → T019 → T020 → T021 → T022
Track B: T023 (email_setup.html) in parallel with T024 (email_reset.html)
```

**Within Phase 7**:
```
Track A: T034 → T035 → T036 → T037 (backend WebAuthn)
Track B: T038 → T039 → T040 → T041 → T042 (frontend WebAuthn)
```

---

## Implementation Strategy

**MVP scope (US1 only — Phase 1 + 2 + 3)**:
Delivers a working email/password login replacing the PIN pad. Backend and frontend changes for the core auth flow. Enough to log in on a freshly migrated instance. No email sending required for MVP login.

**Increment 2 (US1 + US2)**:
Adds admin account creation with email dispatch and password setup flow. Enables onboarding new employees without direct DB access.

**Increment 3 (US1 + US2 + US3)**:
Adds self-service and admin-triggered password reset. Closes the account lifecycle loop.

**Increment 4 (+ US4)**:
Adds onboarding overlay. Safe to deploy independently — no backend changes.

**Full release (+ US5)**:
Adds biometric WebAuthn. Requires `py-webauthn` deployed and new env vars set.

---

## Summary

| Phase | User Story | Tasks | Parallelizable |
|-------|-----------|-------|---------------|
| 1 Setup | — | T001–T004 | T002, T003 |
| 2 Foundational | — | T005–T009 | T007, T008 |
| 3 Core Login | US1 (P1) | T010–T017 | T015, T016 |
| 4 Account Setup | US2 (P2) | T018–T024 | T023, T024 |
| 5 Password Recovery | US3 (P3) | T025–T031 | T026, T027, T028 |
| 6 Onboarding | US4 (P4) | T032–T033 | — |
| 7 Biometric | US5 (P5) | T034–T042 | T041 (partial) |
| 8 Polish | — | T043–T045 | T045 |
| **Total** | | **45 tasks** | **11 parallelizable** |
