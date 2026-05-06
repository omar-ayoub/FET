# Research: App Onboarding & Enhanced Login

**Feature**: 002-app-onboarding
**Date**: 2026-05-04

---

## Decision 1: Biometric / Passkey Technology

**Decision**: WebAuthn (W3C standard, also marketed as "Passkeys") via `py-webauthn` on the backend and `@simplewebauthn/browser` on the frontend.

**Rationale**:
- WebAuthn is the only W3C-standardized API for biometric / device-bound authentication on the web, supported natively in Chrome, Safari, Firefox, Edge, iOS Safari 16+, and Android Chrome 70+
- `py-webauthn` is the most actively maintained Python WebAuthn library; version 2.x supports the full FIDO2/WebAuthn Level 2 spec with good async compatibility
- `@simplewebauthn/browser` is the companion frontend library by the same author; removes browser API complexity and handles attestation/assertion serialization
- Both libraries are permissively licensed (MIT / BSD)
- Biometric credential (private key) never leaves the device's secure enclave — this satisfies the spec's privacy constraint

**Alternatives considered**:
- `fido2` library: lower-level, more boilerplate, less maintained
- Rolling a raw WebAuthn implementation: too error-prone for security-critical code

**Compatibility note**: Devices without biometric hardware (or without OS-level biometric enrollment) will return a NotAllowedError from the browser API. The frontend detects this and suppresses the biometric option entirely.

---

## Decision 2: Email Delivery

**Decision**: `fastapi-mail` (async SMTP client) configured via environment variables. SMTP credentials point to whichever provider the deployer configures (e.g., Resend, Mailgun SMTP relay, or a VPS-local Postfix).

**Rationale**:
- `fastapi-mail` integrates natively with FastAPI's async model and Pydantic settings
- Decoupling from a specific provider (Resend/SendGrid/AWS SES) keeps the app deployable without a paid account — the deployer supplies any SMTP endpoint
- SMTP is universally supported across all transactional email providers as a relay protocol
- In development, a local Mailhog / MailCatcher instance can be used to capture emails without actual delivery

**Alternatives considered**:
- `sendgrid` SDK: provider lock-in, not needed
- Raw `aiosmtplib`: more boilerplate than `fastapi-mail`

**New environment variables required**:
```
PILLARS_MAIL_SERVER=smtp.example.com
PILLARS_MAIL_PORT=587
PILLARS_MAIL_USERNAME=noreply@company.com
PILLARS_MAIL_PASSWORD=<smtp_password>
PILLARS_MAIL_FROM=noreply@company.com
PILLARS_MAIL_FROM_NAME=Pillars Voice Ops
PILLARS_APP_URL=https://omarahmedayoub.xyz   # base URL for links in emails
```

---

## Decision 3: Password Setup and Reset Tokens

**Decision**: Opaque random tokens (`secrets.token_urlsafe(32)`, 256 bits entropy) stored as a SHA-256 hash in a dedicated `auth_tokens` table with expiry timestamps.

**Rationale**:
- Opaque tokens are more revocable than JWTs — a token is invalidated by deleting its row (no clock drift issue)
- Storing only the SHA-256 hash means a DB breach does not expose usable tokens
- Separate `token_type` column distinguishes setup (72h) from reset (1h) tokens in one table
- One row per outstanding token; generating a new token for the same employee invalidates previous ones (delete old + insert new in one transaction)

**Alternatives considered**:
- JWT for reset tokens: harder to revoke individually; overkill for a one-use link
- Plain token stored without hashing: acceptable risk for short-lived tokens but hash is trivial to add

---

## Decision 4: Employee Table Migration Strategy

**Decision**: Additive migration — add new columns (`email`, `password_hash`, `account_status`, `failed_login_count`) to the existing `employees` table with all new columns nullable initially. Existing rows keep their `pin_hash`. A second migration step can drop `pin_hash` once all accounts have been migrated.

**Rationale**:
- Zero-downtime migration: the old auth code still works while the new code is being deployed
- Existing production accounts are not broken; they can be re-invited via email by the admin after deploy
- `pin_hash` is retained as nullable to avoid data loss before explicit confirmation that all users have migrated

**Account status enum**: `pending_setup` | `active` | `locked` | `deactivated`
- New accounts start as `pending_setup` until the user follows the email link and sets their password
- `active` after password is set; `locked` after 10 consecutive failures; `deactivated` by admin action

---

## Decision 5: WebAuthn Credential Storage

**Decision**: New `webauthn_credentials` table with one row per registered device per user. Stores `credential_id` (bytes, indexed), `public_key` (bytes), `sign_count` (integer, updated on each authentication), and `device_name` (display hint for Settings).

**Rationale**:
- One-to-many: a user can register biometric on multiple devices (phone + laptop)
- `sign_count` is a FIDO2 anti-clone counter — rejecting a lower sign_count detects credential cloning
- Storing `device_name` lets the Settings screen display "iPhone 15 fingerprint" rather than an opaque ID

---

## Decision 6: Admin Auth Migration

**Decision**: Admin accounts migrate to email + password along with employees. The `admin_password_hash` column is retained (it can serve as the unified `password_hash`). The `pin_hash` column becomes nullable. Admin login endpoint changes from PIN+password to email+password.

**Rationale**:
- Consistent auth model across all roles
- Avoids a separate admin-only migration path
- The first admin account is seeded directly into the DB by the deployer via CLI (`create_admin` script updated to accept email instead of PIN)

---

## Decision 7: Rate Limiting

**Decision**: Keep IP-based rate limiting for the new login endpoint (existing `rate_limit_attempts` table + slowapi). Additionally, add a per-account consecutive failure counter (`failed_login_count` on `employees`) for the 10-attempt lockout.

**Rationale**:
- IP-level limiting (existing): prevents brute force from a single source
- Account-level limiting (new): prevents distributed brute force against a single email across many IPs
- Two independent mechanisms provide defense in depth without added infrastructure

---

## Decision 8: Frontend — Onboarding State

**Decision**: `localStorage` key `pillars-onboarding-done = "true"`. Per-device, not per-account.

**Rationale**: Fully offline, no DB change, zero latency. Per-spec requirement.

---

## Packages to Add

### Backend
```
py-webauthn>=2.1.0
fastapi-mail>=1.4.0
```

### Frontend
```
@simplewebauthn/browser@^10.0.0
```
