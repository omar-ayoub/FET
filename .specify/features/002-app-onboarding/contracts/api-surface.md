# API Surface: App Onboarding & Enhanced Login

**Feature**: 002-app-onboarding
**Date**: 2026-05-04

---

## Changed Endpoints

### `POST /auth/login`

**Change**: Accept `email` + `password` instead of `pin`.

**Request body**:
```json
{
  "email": "ahmed@company.eg",
  "password": "s3cur3pass"
}
```

**Responses**:
| Status | Condition | Body |
|--------|-----------|------|
| 200 | Credentials valid, account active | `{ access_token, token_type, employee_id, employee_name, is_admin, expires_in }` |
| 401 | Wrong email or password | `{ detail: "Invalid credentials" }` |
| 403 | Account locked | `{ detail: "Account locked", contact_admin: true }` |
| 403 | Account pending setup | `{ detail: "Account not yet activated" }` |
| 403 | Account deactivated | `{ detail: "Account deactivated" }` |
| 429 | IP rate limited | `{ detail: "Too many login attempts", retry_after: <seconds> }` |

**Side effects**: Increments `failed_login_count` on failure; resets it to 0 on success. Locks account when count reaches 10.

---

### `POST /admin/auth/login`

**Change**: Accept `email` + `password` instead of `pin` + `password`.

**Request body**:
```json
{
  "email": "admin@company.eg",
  "password": "AdminPass2026!"
}
```

**Responses**: Same shape as `/auth/login` but returns a token with `is_admin: true`.

---

### `POST /admin/employees` (employee creation)

**Change**: Accept `email` + `name` + `role` instead of `pin` + `name` + `is_admin` + `admin_password`.

**Request body**:
```json
{
  "name": "Ahmed Hassan",
  "email": "ahmed@company.eg",
  "role": "employee"
}
```
`role`: `"employee"` | `"admin"`

**Responses**:
| Status | Condition |
|--------|-----------|
| 201 | Account created; setup email dispatched |
| 409 | Email already registered |
| 422 | Validation error (invalid email format, missing fields) |

**Side effects**: Creates employee with `account_status = pending_setup`; dispatches password-setup email.

---

### `PATCH /admin/employees/{id}`

**Change**: Adds `account_status` to the updatable fields (to deactivate / reactivate). Removes `pin` from updatable fields.

**Request body** (all optional):
```json
{
  "name": "string",
  "is_active": true,
  "account_status": "deactivated"
}
```

---

## New Endpoints

### `POST /auth/forgot-password`

Request a password-reset link. Always returns 200 regardless of whether the email exists (prevents email enumeration).

**Request body**:
```json
{ "email": "ahmed@company.eg" }
```

**Response** `200`:
```json
{ "detail": "If this email is registered, a reset link has been sent." }
```

**Side effects**: If email exists and account is not `pending_setup`, creates a reset token (type `reset`, 1h expiry) and sends email. Invalidates any prior reset token for this account.

---

### `POST /auth/reset-password`

Set a new password using a one-time token from email.

**Request body**:
```json
{
  "token": "<raw_token_from_email>",
  "password": "newpassword123"
}
```

**Responses**:
| Status | Condition |
|--------|-----------|
| 200 | Password updated; all biometric credentials revoked |
| 400 | Token invalid, expired, or already used |
| 422 | Password too short (< 8 chars) |

**Side effects**: Sets `password_hash`, sets `account_status = active`, resets `failed_login_count = 0`, marks token as used, deletes all `webauthn_credentials` for this employee.

---

### `POST /auth/setup-password`

Set the initial password for a new account (same mechanics as reset, different token type).

**Request body**:
```json
{
  "token": "<raw_token_from_setup_email>",
  "password": "mypassword123"
}
```

**Responses**: Same as `/auth/reset-password`.

**Side effects**: Same as `/auth/reset-password` except `account_status` transitions from `pending_setup` → `active`.

---

### `POST /auth/webauthn/register/begin`

*Requires valid JWT.* Returns registration options for the browser's WebAuthn API.

**Request body**: `{}` (empty)

**Response** `200`: WebAuthn `PublicKeyCredentialCreationOptions` JSON (per py-webauthn output format).

---

### `POST /auth/webauthn/register/complete`

*Requires valid JWT.* Verifies and stores the new credential.

**Request body**:
```json
{
  "credential": { /* RegistrationResponseJSON from @simplewebauthn/browser */ },
  "device_name": "iPhone 15"
}
```

**Responses**:
| Status | Condition |
|--------|-----------|
| 201 | Credential registered |
| 400 | Verification failed |

---

### `POST /auth/webauthn/authenticate/begin`

*No auth required.* Returns authentication options for the browser's WebAuthn API.

**Request body**:
```json
{ "email": "ahmed@company.eg" }
```

**Response** `200`: WebAuthn `PublicKeyCredentialRequestOptions` JSON.

**Response** `404`: Email not found or no credentials registered.

---

### `POST /auth/webauthn/authenticate/complete`

*No auth required.* Verifies assertion and returns a JWT on success.

**Request body**:
```json
{
  "email": "ahmed@company.eg",
  "credential": { /* AuthenticationResponseJSON from @simplewebauthn/browser */ }
}
```

**Responses**:
| Status | Condition |
|--------|-----------|
| 200 | `{ access_token, token_type, employee_id, employee_name, is_admin, expires_in }` |
| 401 | Verification failed |
| 400 | Sign count regression (possible credential clone) |

**Side effects**: Updates `sign_count` and `last_used_at` on the credential row.

---

### `DELETE /auth/webauthn/credentials/{credential_id}`

*Requires valid JWT.* Employee removes their own biometric credential (disables biometric on a device).

**Responses**:
| Status | Condition |
|--------|-----------|
| 204 | Credential deleted |
| 404 | Credential not found or doesn't belong to the requesting employee |

---

### `POST /admin/employees/{id}/reset-password`

*Requires admin JWT.* Admin triggers a password reset for any account. Sends reset email and invalidates current password.

**Request body**: `{}` (empty)

**Response** `200`: `{ "detail": "Password reset email dispatched." }`

**Side effects**: Generates reset token, dispatches email, sets `password_hash = NULL`, sets `account_status = pending_setup` if was `locked`.

---

### `GET /auth/verify` (unchanged)

No change to this endpoint. It continues to verify JWTs regardless of how they were issued.

---

## Email Templates Required

| Template | Trigger | Link destination | Token expiry |
|----------|---------|-----------------|-------------|
| Account setup | Admin creates account | `/setup-password?token=<raw>` | 72 hours |
| Password reset | Forgot password / admin reset | `/reset-password?token=<raw>` | 1 hour |

Both templates must be bilingual (Arabic + English) or detect the employee's stored language preference.

---

## Frontend Routes Added

| Path | Component | Description |
|------|-----------|-------------|
| `/setup-password` | `SetupPasswordPage` | Initial password set via email link |
| `/reset-password` | `ResetPasswordPage` | Password reset via email link |

These routes are **public** (no auth required). They read `?token=` from the query string.
