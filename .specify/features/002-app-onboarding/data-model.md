# Data Model: App Onboarding & Enhanced Login

**Feature**: 002-app-onboarding
**Date**: 2026-05-04

---

## Existing Tables Modified

### `employees` (modified — migration 006)

New columns added; all nullable to allow zero-downtime migration:

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `email` | `VARCHAR(255)` | YES (initially) | — | Unique; lowercased on write; becomes required for new accounts |
| `password_hash` | `VARCHAR(255)` | YES (initially) | — | bcrypt hash of user-set password; replaces `pin_hash` for new auth |
| `account_status` | `VARCHAR(20)` | NO | `'pending_setup'` | Enum: `pending_setup`, `active`, `locked`, `deactivated` |
| `failed_login_count` | `INTEGER` | NO | `0` | Resets to 0 on any successful login; triggers lockout at 10 |

Existing columns retained (unchanged):

| Column | Change |
|--------|--------|
| `pin_hash` | Made nullable — existing rows keep their value; new rows leave it NULL |
| `admin_password_hash` | Retained; serves as `password_hash` for existing admin accounts until migration |
| `is_admin` | Unchanged |
| `is_active` | Unchanged (maps to `deactivated` status going forward) |
| `name` | Unchanged |

**Unique constraint added**: `UNIQUE (email)` where `email IS NOT NULL`

---

## New Tables

### `auth_tokens` (migration 006)

Stores one-time tokens for account password setup and password reset flows.

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | `SERIAL` | NO | Primary key |
| `employee_id` | `INTEGER` | NO | FK → `employees.id` ON DELETE CASCADE |
| `token_hash` | `VARCHAR(64)` | NO | SHA-256 hex digest of the raw token; raw token is never stored |
| `token_type` | `VARCHAR(20)` | NO | `'setup'` (72h) or `'reset'` (1h) |
| `expires_at` | `TIMESTAMPTZ` | NO | Computed at creation time based on token_type |
| `used_at` | `TIMESTAMPTZ` | YES | Set when the token is consumed; NULL = still valid |
| `created_at` | `TIMESTAMPTZ` | NO | Server default `now()` |

**Indexes**: `token_hash` (unique); `employee_id`

**Invariant**: Only one active (unused, unexpired) token per employee per token_type. Creating a new token deletes any previous one for the same employee + type in the same transaction.

---

### `webauthn_credentials` (migration 006)

Stores per-device WebAuthn/passkey registrations. One user can have many rows (one per enrolled device).

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | `SERIAL` | NO | Primary key |
| `employee_id` | `INTEGER` | NO | FK → `employees.id` ON DELETE CASCADE |
| `credential_id` | `BYTEA` | NO | FIDO2 credential ID returned by the authenticator; globally unique |
| `public_key` | `BYTEA` | NO | COSE-encoded public key for verifying assertions |
| `sign_count` | `INTEGER` | NO | Anti-clone counter; updated on every successful authentication |
| `device_name` | `VARCHAR(100)` | YES | Display hint (e.g., "iPhone 15") shown in Settings |
| `created_at` | `TIMESTAMPTZ` | NO | Server default `now()` |
| `last_used_at` | `TIMESTAMPTZ` | YES | Updated on every successful biometric login |

**Indexes**: `credential_id` (unique); `employee_id`

---

## State Machine — Account Status

```
[Admin creates account]
        │
        ▼
  pending_setup  ──(password set via email link)──► active
        │
        │  (link expires / admin resends)
        └──────────────────────────────────────────► pending_setup (reset)

  active ──(10 consecutive password failures)──► locked
  active ──(admin deactivates)─────────────────► deactivated

  locked ──(password reset via email)──► active
  locked ──(admin triggers reset)──────► active  (reset email sent)

  deactivated ──(admin reactivates)──► active
```

---

## State Machine — Auth Token Lifecycle

```
[Admin action / forgot-password request]
        │
        ▼
     created (token_hash stored, used_at = NULL)
        │
        ├──(token followed, password set)──► consumed (used_at = now())
        │
        └──(expires_at < now())────────────► expired (treated as invalid, row deleted on next cleanup)
```

---

## Entity Relationships

```
employees (1) ──── (many) auth_tokens
employees (1) ──── (many) webauthn_credentials
employees (1) ──── (many) expenses          [existing]
employees (1) ──── (many) corrections       [existing]
employees (1) ──── (many) ai_usage_logs     [existing]
```

---

## Frontend Local State (not persisted to DB)

| Key | Storage | Value | Cleared when |
|-----|---------|-------|-------------|
| `pillars-onboarding-done` | `localStorage` | `"true"` | Never (or when browser storage is cleared) |
| WebAuthn credential reference | Browser credential store (secure enclave) | Opaque | When biometric disabled in Settings or on password reset |

---

## Migration Plan

**Migration 006** (`006_email_password_auth.py`):

1. Add `email VARCHAR(255) UNIQUE NULLS NOT DISTINCT` to `employees`
2. Add `password_hash VARCHAR(255)` to `employees` (nullable)
3. Add `account_status VARCHAR(20) NOT NULL DEFAULT 'active'` to `employees`
   - Existing rows get `'active'` so they are not locked out during migration
4. Add `failed_login_count INTEGER NOT NULL DEFAULT 0` to `employees`
5. Make `pin_hash` nullable (`ALTER COLUMN pin_hash DROP NOT NULL`)
6. Create `auth_tokens` table
7. Create `webauthn_credentials` table
8. Create index on `employees.email`
9. Create index on `webauthn_credentials.credential_id`
