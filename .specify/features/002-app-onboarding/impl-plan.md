# Implementation Plan: App Onboarding & Enhanced Login

**Feature**: 002-app-onboarding
**Date**: 2026-05-04
**Spec**: [spec.md](./spec.md)
**Research**: [research.md](./research.md)
**Data Model**: [data-model.md](./data-model.md)
**API Contracts**: [contracts/api-surface.md](./contracts/api-surface.md)

---

## Constitution Check

| Principle | Applies | Status | Notes |
|-----------|---------|--------|-------|
| P1 Offline-First | Partial | Compliant | Onboarding and biometric prompt work offline; login requires connectivity and must show a clear offline message |
| P2 Voice-First UX | Partial | Compliant | Login and onboarding are pre-voice-capture flows; 44×44px targets enforced, one-thumb operable |
| P3 Bilingual RTL | Yes | Compliant | All new strings via `t()`, logical properties only, `ar-u-nu-latn` for numerals |
| P4 AI as Assistive | No | N/A | No AI involvement in auth or onboarding |
| P5 Constitutional Tech Stack | Yes | Compliant | React 18, FastAPI, SQLAlchemy 2.0 Mapped[], Pydantic V2, Alembic — no deviations |
| P6 Layered Architecture | Yes | Compliant | New routers → services → repositories; no reverse imports |
| P7 Security by Default | Yes | **AMENDMENT REQUIRED** | P7 mandates PIN + bcrypt + JWT. This plan replaces employee PIN with email + bcrypt + JWT and adds WebAuthn. Auth remains bcrypt-hashed and JWT-gated; only the credential type changes. A MINOR constitution amendment must be applied to P7 before implementation is merged. |
| P8 Sunlight-Readable UI | Yes | Compliant | New login, setup, and onboarding screens must meet 7:1 contrast; dark mode required |
| P9 Runtime Configurability | Partial | Compliant | Token expiry durations can be added to `app_config` in a future iteration; not blocking |
| P10 Progressive AI Improvement | No | N/A | No corrections or glossary involvement |

**Gate result**: CONDITIONAL PASS — implementation may proceed; P7 constitution amendment must be merged before or alongside this feature.

---

## Technical Context

| Item | Decision |
|------|----------|
| Biometric API (backend) | `py-webauthn >= 2.1.0` |
| Biometric API (frontend) | `@simplewebauthn/browser ^10.0.0` |
| Email delivery | `fastapi-mail >= 1.4.0` + SMTP |
| Password hashing | `bcrypt` (already in use via `passlib[bcrypt]` — retain) |
| Reset/setup tokens | `secrets.token_urlsafe(32)` → SHA-256 stored in `auth_tokens` table |
| Account lockout | Per-account `failed_login_count` on `employees` table; threshold = 10 |
| IP rate limiting | Existing `rate_limit_attempts` + slowapi (unchanged) |
| DB migration | Migration 006: extend `employees`, create `auth_tokens`, `webauthn_credentials` |
| Onboarding state | `localStorage` key `pillars-onboarding-done` (no DB) |
| New public frontend routes | `/setup-password`, `/reset-password` |
| Admin first-account seeding | `create_admin` CLI updated to accept `email` instead of PIN |

---

## Phase 1: Backend Foundation

### Task 1.1 — Add dependencies to `backend/requirements.txt`
```
py-webauthn>=2.1.0
fastapi-mail>=1.4.0
```

### Task 1.2 — Extend `backend/app/config.py` (Settings)
Add new fields to `Settings`:
- `mail_server: str`
- `mail_port: int = 587`
- `mail_username: str`
- `mail_password: str`
- `mail_from: str`
- `mail_from_name: str = "Pillars Voice Ops"`
- `app_url: str`
- `webauthn_rp_id: str` (relying party ID, e.g. `"omarahmedayoub.xyz"`)
- `webauthn_rp_name: str = "Pillars Voice Ops"`
- `webauthn_origin: str` (e.g. `"https://omarahmedayoub.xyz"`)
- `auth_setup_token_expiry_hours: int = 72`
- `auth_reset_token_expiry_hours: int = 1`
- `auth_lockout_threshold: int = 10`

### Task 1.3 — Migration 006: `006_email_password_auth.py`
Steps (in order, all in one Alembic migration):
1. `ALTER TABLE employees ALTER COLUMN pin_hash DROP NOT NULL`
2. `ALTER TABLE employees ADD COLUMN email VARCHAR(255)`
3. `CREATE UNIQUE INDEX employees_email_unique ON employees (email) WHERE email IS NOT NULL`
4. `ALTER TABLE employees ADD COLUMN password_hash VARCHAR(255)`
5. `ALTER TABLE employees ADD COLUMN account_status VARCHAR(20) NOT NULL DEFAULT 'active'`
6. `ALTER TABLE employees ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0`
7. Create `auth_tokens` table (see data-model.md)
8. Create `webauthn_credentials` table (see data-model.md)

Downgrade: drop the new columns and tables; restore `pin_hash NOT NULL`.

### Task 1.4 — Update `backend/app/models/employee.py`
Add mapped columns:
```python
email: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True, index=True)
password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
account_status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="active")
failed_login_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=sa_text("0"))
pin_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)  # make nullable
```
Add relationships:
```python
auth_tokens: Mapped[list["AuthToken"]] = relationship("AuthToken", back_populates="employee", cascade="all, delete-orphan")
webauthn_credentials: Mapped[list["WebAuthnCredential"]] = relationship("WebAuthnCredential", back_populates="employee", cascade="all, delete-orphan")
```

### Task 1.5 — Create `backend/app/models/auth_token.py`
SQLAlchemy model for `auth_tokens` table. Fields: `id`, `employee_id`, `token_hash`, `token_type`, `expires_at`, `used_at`, `created_at`. Relationship back to `Employee`.

### Task 1.6 — Create `backend/app/models/webauthn_credential.py`
SQLAlchemy model for `webauthn_credentials` table. Fields: `id`, `employee_id`, `credential_id` (LargeBinary), `public_key` (LargeBinary), `sign_count`, `device_name`, `created_at`, `last_used_at`. Relationship back to `Employee`.

### Task 1.7 — Update `backend/app/models/__init__.py`
Export `AuthToken`, `WebAuthnCredential`.

---

## Phase 2: Backend Auth Service (Email + Password)

### Task 2.1 — Create `backend/app/services/email_service.py`
Async service wrapping `fastapi-mail`. Methods:
- `send_setup_email(to_email, name, setup_url, lang)` — sends account setup link
- `send_reset_email(to_email, name, reset_url, lang)` — sends password reset link
Uses Jinja2 templates for HTML body (bilingual: include both Arabic and English blocks, or detect `lang`).

### Task 2.2 — Create `backend/app/services/token_service.py`
Methods:
- `generate_token(employee_id, token_type, session) -> str` — creates raw token, stores SHA-256 hash, deletes prior same-type token for employee
- `verify_token(raw_token, token_type, session) -> Employee | None` — checks hash, expiry, used_at; returns employee if valid
- `consume_token(token_id, session)` — marks token as used

### Task 2.3 — Rewrite `backend/app/services/auth.py`

Replace `authenticate_by_pin` with:
- `authenticate_by_email_password(email, password, ip) -> Employee | AuthError`
  - Lowercases email for lookup
  - Returns specific error codes: `invalid_credentials`, `account_locked`, `account_pending`, `account_deactivated`
  - On failure: increments `failed_login_count`; if count reaches `auth_lockout_threshold`, sets `account_status = 'locked'`
  - On success: resets `failed_login_count = 0`

Add:
- `unlock_by_password_reset(employee, session)` — resets count and sets status to `active`

Retain:
- `create_token()` — unchanged
- `verify_token()` — unchanged
- `check_rate_limit()` — unchanged

### Task 2.4 — Create `backend/app/repositories/auth_repo.py` (replace/extend)
Add repository methods:
- `find_active_employee_by_email(email) -> Employee | None`
- `create_auth_token(employee_id, token_hash, token_type, expires_at)`
- `find_auth_token_by_hash(token_hash, token_type) -> AuthToken | None`
- `consume_auth_token(token_id)`
- `invalidate_tokens_for_employee(employee_id, token_type)`

### Task 2.5 — Rewrite `backend/app/routers/auth.py`

Replace existing `POST /auth/login` handler:
- Accept `{ email, password }` body
- Call `authenticate_by_email_password`
- Map error codes to HTTP responses (401 invalid, 403 locked/pending/deactivated, 429 rate limited)

Add new route handlers:
- `POST /auth/forgot-password` → `token_service.generate_token` + `email_service.send_reset_email`
- `POST /auth/reset-password` → `token_service.verify_token` + set `password_hash` + `unlock_by_password_reset` + revoke webauthn
- `POST /auth/setup-password` → same as reset; additionally sets `account_status = 'active'`
- `GET /auth/verify` — unchanged

### Task 2.6 — Update Pydantic schemas in `backend/app/schemas/auth.py`
- `LoginRequest`: change `pin: str` → `email: EmailStr, password: str`
- `ForgotPasswordRequest`: `email: EmailStr`
- `SetPasswordRequest`: `token: str, password: str` (min length 8)
- `LoginResponse`: add `is_admin: bool`

### Task 2.7 — Update admin auth router `backend/app/routers/admin/auth.py`
Change admin login to accept `{ email, password }` — call same `authenticate_by_email_password` but gate on `is_admin = True`.

### Task 2.8 — Update `backend/app/cli/create_admin.py`
Replace `--pin` argument with `--email`. Create account with `account_status = 'active'` and set `password_hash` directly (admin sets initial password via CLI; they communicate it to themselves).

---

## Phase 3: Backend WebAuthn

### Task 3.1 — Create `backend/app/services/webauthn_service.py`
Using `py-webauthn`:
- `generate_registration_options(employee) -> dict` — returns options for `startRegistration`
- `verify_registration(employee, credential_json, device_name, session) -> WebAuthnCredential`
- `generate_authentication_options(email, session) -> dict` — looks up credentials for employee
- `verify_authentication(email, credential_json, session) -> Employee` — verifies assertion, updates sign_count

### Task 3.2 — Create `backend/app/repositories/webauthn_repo.py`
- `create_credential(employee_id, credential_id, public_key, sign_count, device_name)`
- `find_credentials_by_employee(employee_id) -> list[WebAuthnCredential]`
- `find_credential_by_id(credential_id_bytes) -> WebAuthnCredential | None`
- `update_sign_count(credential_id, new_count)`
- `delete_credentials_for_employee(employee_id)`
- `delete_credential(credential_id, employee_id)`

### Task 3.3 — Create `backend/app/routers/webauthn.py`
Route handlers for:
- `POST /auth/webauthn/register/begin` (JWT required)
- `POST /auth/webauthn/register/complete` (JWT required)
- `POST /auth/webauthn/authenticate/begin` (public)
- `POST /auth/webauthn/authenticate/complete` (public)
- `DELETE /auth/webauthn/credentials/{credential_id}` (JWT required)

WebAuthn challenge must be stored server-side between begin and complete calls. Use a short-lived DB-backed challenge (add `challenge` column to `webauthn_credentials` staging, or a separate `webauthn_challenges` table with a 5-minute expiry).

### Task 3.4 — Register WebAuthn router in `backend/app/main.py`
Add `app.include_router(webauthn_router)` alongside existing routers.

---

## Phase 4: Admin Dashboard — Account Management

### Task 4.1 — Update `backend/app/schemas/admin_employee.py`
- `EmployeeCreate`: replace `pin`, `admin_password` with `email: EmailStr`, `role: Literal["employee", "admin"]`
- `EmployeeListItem`: add `email`, `account_status`
- `EmployeeDetail`: add `email`, `account_status`, `has_webauthn: bool`

### Task 4.2 — Update `backend/app/services/admin_service.py`
- `create_employee`: create with `account_status = 'pending_setup'`, generate setup token, call email service
- `reset_employee_password(employee_id, admin_id, session)`: new method — generate reset token, send email, invalidate password

### Task 4.3 — Update `backend/app/routers/admin/employees.py`
- `POST /admin/employees`: use new `create_employee` signature
- `POST /admin/employees/{id}/reset-password`: new endpoint → `reset_employee_password`
- `PATCH /admin/employees/{id}`: accept `account_status` field for deactivation/reactivation

---

## Phase 5: Frontend — Login & Password Flows

### Task 5.1 — Rewrite `src/pages/LoginPage.tsx`
Replace PIN pad with:
- Email input field
- Password input field (type="password", with show/hide toggle)
- "Forgot password?" link → `/forgot-password`
- Submit button
- Biometric button (fingerprint icon) — shown only if `localStorage.getItem('pillars-webauthn-credential-id')` is set AND `window.PublicKeyCredential` is available
- Offline detection: if `!navigator.onLine`, show inline message instead of form

Biometric button tap:
1. Call `POST /auth/webauthn/authenticate/begin` with stored email
2. Call `startAuthentication()` from `@simplewebauthn/browser`
3. Call `POST /auth/webauthn/authenticate/complete`
4. Store JWT, navigate to home / onboarding

### Task 5.2 — Create `src/pages/SetupPasswordPage.tsx`
Public route at `/setup-password?token=<raw>`. Shows:
- Password field + confirm password field
- Submit → `POST /auth/setup-password`
- On success: navigate to `/login` with a success message
- On 400 (token invalid/expired): show error + link to contact admin

### Task 5.3 — Create `src/pages/ResetPasswordPage.tsx`
Public route at `/reset-password?token=<raw>`. Same layout as SetupPasswordPage → `POST /auth/reset-password`.

### Task 5.4 — Create `src/pages/ForgotPasswordPage.tsx`
Public route at `/forgot-password`. Shows:
- Email input
- Submit → `POST /auth/forgot-password`
- Always shows "If registered, check your email" regardless of response

### Task 5.5 — Update `src/App.tsx`
Add public routes:
- `/setup-password` → `SetupPasswordPage`
- `/reset-password` → `ResetPasswordPage`
- `/forgot-password` → `ForgotPasswordPage`

### Task 5.6 — Update `src/services/authService.ts`
- Change `loginWithPin(pin)` → `loginWithEmail(email, password)`
- Add `forgotPassword(email)`
- Add `setupPassword(token, password)`
- Add `resetPassword(token, password)`

### Task 5.7 — Update `src/contexts/AuthContext.tsx`
- Update `login()` to call `loginWithEmail`
- Add `forgotPassword()`, `setupPassword()`, `resetPassword()` methods
- Update `LoginResult` type to include `account_locked`, `account_pending`, `account_deactivated` error codes

---

## Phase 6: Frontend — WebAuthn / Biometric

### Task 6.1 — Add `@simplewebauthn/browser` to `package.json`
```
npm install @simplewebauthn/browser
```

### Task 6.2 — Create `src/services/webauthnService.ts`
- `isBiometricAvailable(): boolean` — checks `window.PublicKeyCredential` + `platform authenticator` availability
- `beginRegistration(token: string): Promise<void>` — begin/complete flow, stores `credential_id` in localStorage
- `beginAuthentication(email: string): Promise<LoginResponse>` — begin/complete flow, returns JWT
- `deleteCredential(credentialId: string, token: string): Promise<void>`

### Task 6.3 — Create `src/components/BiometricEnrollPrompt.tsx`
Modal shown once after onboarding is dismissed (if biometric is available and not yet enrolled):
- Title + explanation text (bilingual)
- "Enable biometric" button → calls `webauthnService.beginRegistration`
- "Not now" button → sets `localStorage.setItem('pillars-webauthn-prompt-dismissed', 'true')`
- On enroll success: sets enrolled state, dismisses modal

### Task 6.4 — Update `src/pages/SettingsPage.tsx`
Add biometric section:
- Shows "Enable biometric login" toggle if `isBiometricAvailable()`
- If enrolled: toggle is ON; disabling calls `deleteCredential`
- If not enrolled: toggle is OFF; enabling triggers `beginRegistration`

---

## Phase 7: Frontend — Onboarding

### Task 7.1 — Create `src/components/OnboardingOverlay.tsx`
Full-screen overlay rendered inside `ProtectedRoute` (above the `Outlet`):
- Reads `localStorage.getItem('pillars-onboarding-done')`; if set, renders nothing
- Three slides with title, body, icon (SVG), and navigation controls
- Slide position: dot indicator
- Slide 1 & 2: "Skip" button (end of header row)
- Slide 3: "Get Started" primary button
- On complete or skip: `localStorage.setItem('pillars-onboarding-done', 'true')` + `onDismiss()` callback

### Task 7.2 — Update `src/components/ProtectedRoute.tsx`
After auth check passes, render `<OnboardingOverlay onDismiss={() => setShowBiometricPrompt(true)} />` above `<Outlet />`. Use local state to sequence:
1. Show onboarding if not done
2. After onboarding dismissed: show biometric prompt if eligible
3. After biometric prompt handled: render home (Outlet)

---

## Phase 8: i18n Strings

### Task 8.1 — Update `src/i18n/locales/ar.json` and `en.json`

Add keys under new namespaces:

**`login`** namespace (AR + EN):
```json
{
  "email_placeholder": "...",
  "password_placeholder": "...",
  "submit": "...",
  "forgot_password": "...",
  "biometric_button_label": "...",
  "error_invalid_credentials": "...",
  "error_account_locked": "...",
  "error_account_pending": "...",
  "error_offline": "..."
}
```

**`auth`** namespace (extend existing):
```json
{
  "setup_password_title": "...",
  "reset_password_title": "...",
  "new_password_placeholder": "...",
  "confirm_password_placeholder": "...",
  "password_too_short": "...",
  "passwords_mismatch": "...",
  "token_invalid": "...",
  "forgot_password_title": "...",
  "forgot_password_email_sent": "..."
}
```

**`onboarding`** namespace (new):
```json
{
  "slide1": { "title": "...", "body": "..." },
  "slide2": { "title": "...", "body": "..." },
  "slide3": { "title": "...", "body": "..." },
  "skip": "...",
  "get_started": "...",
  "slide_indicator": "{{current}} of {{total}}"
}
```

**`biometric`** namespace (new):
```json
{
  "prompt_title": "...",
  "prompt_body": "...",
  "enable": "...",
  "not_now": "...",
  "settings_toggle_label": "...",
  "unavailable": "..."
}
```

---

## Phase 9: Email Templates

### Task 9.1 — Create `backend/app/templates/email_setup.html` (Jinja2)
Variables: `{{ name }}`, `{{ setup_url }}`, `{{ expiry_hours }}`
Bilingual: include Arabic block (RTL) and English block (LTR). Subject line in both languages.

### Task 9.2 — Create `backend/app/templates/email_reset.html` (Jinja2)
Same structure as setup template. Different subject and body copy.

---

## Phase 10: Update `.env` and Docker Compose

### Task 10.1 — Update `.env.example`
Add:
```
PILLARS_MAIL_SERVER=smtp.resend.com
PILLARS_MAIL_PORT=587
PILLARS_MAIL_USERNAME=resend
PILLARS_MAIL_PASSWORD=
PILLARS_MAIL_FROM=noreply@company.eg
PILLARS_MAIL_FROM_NAME=Pillars Voice Ops
PILLARS_APP_URL=https://omarahmedayoub.xyz
PILLARS_WEBAUTHN_RP_ID=omarahmedayoub.xyz
PILLARS_WEBAUTHN_RP_NAME=Pillars Voice Ops
PILLARS_WEBAUTHN_ORIGIN=https://omarahmedayoub.xyz
```

### Task 10.2 — Update `docker-compose.yml`
Pass new env vars to the `api` service.

---

## Execution Order

```
1.1  Add Python dependencies
1.2  Extend Settings (config.py)
1.3  Migration 006
1.4  Update Employee model
1.5  Create AuthToken model
1.6  Create WebAuthnCredential model
1.7  Update models/__init__.py
2.1  EmailService
2.2  TokenService
2.3  Rewrite AuthService
2.4  Extend AuthRepository
2.5  Rewrite auth router
2.6  Update auth schemas
2.7  Update admin auth router
2.8  Update create_admin CLI
3.1  WebAuthnService
3.2  WebAuthnRepository
3.3  WebAuthn router
3.4  Register WebAuthn router in main.py
4.1  Update admin employee schemas
4.2  Update admin service
4.3  Update admin employees router
5.1  Rewrite LoginPage
5.2  SetupPasswordPage
5.3  ResetPasswordPage
5.4  ForgotPasswordPage
5.5  Update App.tsx routes
5.6  Update authService.ts
5.7  Update AuthContext.tsx
6.1  Install @simplewebauthn/browser
6.2  webauthnService.ts
6.3  BiometricEnrollPrompt.tsx
6.4  Update SettingsPage.tsx
7.1  OnboardingOverlay.tsx
7.2  Update ProtectedRoute.tsx
8.1  i18n strings (AR + EN)
9.1  Email template — setup
9.2  Email template — reset
10.1 Update .env.example
10.2 Update docker-compose.yml
```

Tasks within phases 1–4 are backend-only and can be worked independently of phases 5–8 (frontend). Tasks 3.x (WebAuthn backend) depend on 1.x being complete. Tasks 5.x–7.x can be developed in parallel with 2.x–4.x.

---

## Definition of Done

- [ ] Migration 006 applies cleanly with `alembic upgrade head`
- [ ] `POST /auth/login` accepts email + password; rejects PIN
- [ ] `POST /admin/auth/login` accepts email + password
- [ ] Account setup email is sent when admin creates a new account
- [ ] Password reset email is sent when "Forgot password?" is used or admin triggers reset
- [ ] Account locks after 10 consecutive password failures; unlocked by password reset
- [ ] WebAuthn registration and authentication complete successfully on a test device
- [ ] Biometric login produces the same JWT as email/password login
- [ ] Biometric credentials are revoked on password reset
- [ ] `DELETE /auth/webauthn/credentials/{id}` removes the credential and disables biometric on that device
- [ ] LoginPage shows email + password form (no PIN pad)
- [ ] Biometric button appears only when biometric is available and enrolled
- [ ] SetupPasswordPage and ResetPasswordPage work from email links
- [ ] OnboardingOverlay appears once after first login and never again
- [ ] BiometricEnrollPrompt appears once after onboarding, dismissible
- [ ] All new UI text bilingual and RTL-correct
- [ ] No hardcoded strings in any new component
- [ ] All touch targets ≥ 44×44px
- [ ] P7 constitution amendment merged
- [ ] `create_admin` CLI updated and tested with email argument
- [ ] `.env.example` updated with all new variables
