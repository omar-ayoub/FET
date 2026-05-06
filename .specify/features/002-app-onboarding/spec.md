# Feature Specification: App Onboarding & Enhanced Login

**Feature ID**: 002
**Branch**: feat/002-app-onboarding
**Created**: 2026-05-04
**Updated**: 2026-05-04
**Status**: Implemented (Phases 1-3, 6, 7 backend, 8 i18n complete; Phases 4-5, 7.5 deferred for email service & WebAuthn frontend)

---

## Summary

Two related improvements to the user experience for both employees and administrators:

1. **Enhanced Login** — All users (employees and admins) log in with their company email address and a password they set themselves. Biometric authentication (fingerprint or face recognition) is available as an optional fast-login method after the first successful email/password login on any device.

2. **Onboarding** — A first-run guided walkthrough shown once to new employees after their first login, orienting them to the three core interactions: recording by voice, reviewing AI-extracted results, and understanding offline sync.

---

## Clarifications

### Session 2026-05-04 — Implementation Scope

- Q: Should email service (account setup, password reset emails) be implemented immediately? → A: **Deferred.** Email infrastructure is in place (fastapi-mail, templates ready), but email *sending* is not activated. Email/password login uses email as the identifier only. Phases 4-5 (account creation flow, password recovery emails) are deferred until SMTP credentials are available.

- Q: Should WebAuthn frontend integration be completed? → A: **Partial.** Backend API is fully implemented (5 endpoints, challenge/response verification). Frontend has biometric device detection and enrollment prompt, but full @simplewebauthn/browser integration (browser library for credential challenge/response) is deferred pending npm package installation.

- Q: What about the account status transitions and lockout logic? → A: **Implemented.** Account states (pending_setup, active, locked, deactivated) are fully functional. Lockout after 10 failed attempts is enforced server-side with bcrypt verification and failed-count tracking.

- Q: How should the initial test work without email service? → A: **Create test user directly.** For development/testing, bypass the email flow by directly inserting an employee with bcrypt-hashed password using a Python script or admin CLI (when ready).

- Q: Should password reset revoke biometric credentials? → A: **Yes, when implemented.** When password reset endpoints are activated (Phase 5), they will automatically delete all WebAuthn credentials for that employee.

---

## Problem Statement

**Authentication gap**: The current 4-digit PIN system does not suit a business context. PINs are easily shared, guessed, or forgotten; they carry no identity — any person who knows the PIN can log in as that employee. For companies using this app, each user needs a verifiable, private identity tied to their company email. Admins currently use a PIN + separate password, which is inconsistent and not tied to their business identity.

**Onboarding gap**: New field coordinators open the app for the first time with no guidance. The hold-to-record interaction and the AI review step are non-obvious, leading to hesitation, incorrect captures, and abandoned first sessions.

---

## Goals

### Enhanced Login
- Give every user (employee and admin) a unique login identity tied to their company email address
- Allow users to set and own their own passwords, rather than receiving an opaque PIN from an admin
- Provide a biometric fast-login path (fingerprint, face ID) on supported devices for frequent users
- Give business owners / system admins full control over account creation without requiring developer involvement
- Make the login experience consistent across employee and admin roles

### Onboarding
- Orient new employees to the three primary interactions in under 2 minutes
- Reduce first-session abandonment before the first voice recording
- Support Arabic (RTL, default) and English without code duplication
- Show once and never interrupt returning users

---

## Out of Scope

- Self-service account registration — all accounts are created by an authorized admin
- Social / OAuth login (Google Workspace, Microsoft Entra, etc.)
- Multi-factor authentication codes (SMS / TOTP) — biometric serves as the second factor on device
- Password-less-only flows — email/password must always remain a valid fallback
- Backend tracking of onboarding completion — local device state only
- Interactive guided tours that intercept live UI elements
- Video or audio content in onboarding screens
- Per-device audit of which devices have biometric enrolled

---

## User Scenarios & Testing

### Scenario 1: Admin creates an employee account
A business admin opens the admin dashboard and creates a new employee account by entering the employee's company email address. The system sends a welcome email to that address containing a link to set their password. The employee follows the link, sets their password, and can then log in.

**Acceptance criteria**:
- Admin enters an email address to create an employee account
- System dispatches a password-setup email to that address
- The setup link expires after 72 hours if unused
- After the employee sets their password, the account is active and login is possible
- Attempting to create an account with an email that already exists is rejected with a clear message

### Scenario 2: Employee logs in for the first time
The employee opens the app, enters their company email and the password they set. They are authenticated and the app proceeds to onboarding (first time) or home (returning).

**Acceptance criteria**:
- Email and password fields are visible on the login screen
- Successful credential entry produces a valid session
- First login navigates to onboarding before the home screen
- After onboarding is completed or skipped, the biometric enrollment prompt is shown (on supported devices)

### Scenario 3: Employee enables biometric
After completing onboarding, the employee is prompted to enable biometric login on the current device. They confirm with their fingerprint or face scan. On the next login, the biometric prompt appears as the primary option.

**Acceptance criteria**:
- Biometric prompt appears once, after onboarding is dismissed, on devices with biometric hardware
- Enrollment requires one successful biometric scan to confirm it works
- On subsequent logins, the biometric option is shown before the email/password form
- Successful biometric scan completes login in under 2 seconds
- "Not now" dismisses the prompt; biometric can be enabled later from Settings

### Scenario 4: Biometric fails — fallback to email/password
A user's biometric scan fails 3 consecutive times. The app falls back to the email/password form. The user enters their credentials and is logged in normally.

**Acceptance criteria**:
- After 3 biometric failures, the app automatically shows the email/password form
- No lockout is triggered by biometric failures
- Email/password login succeeds normally after biometric failure

### Scenario 5: Employee resets forgotten password
An employee cannot remember their password. They tap "Forgot password?" on the login screen, enter their email, and receive a password-reset link. They set a new password and log in. Their biometric enrollment on the device is revoked and re-prompted.

**Acceptance criteria**:
- "Forgot password?" link is visible on the login screen
- Entering a registered email sends a reset link to that address
- The reset link expires after 1 hour if unused
- Logging in with the new password succeeds
- Biometric enrollment is revoked and the enrollment prompt is shown again on next login

### Scenario 6: Admin creates another admin account
The primary admin (added directly by the system owner) can create additional admin accounts by entering a company email. The new admin receives a password-setup email and sets their password before first login. Admin accounts have access to the full admin dashboard.

**Acceptance criteria**:
- Admin account creation is available within the admin dashboard user management section
- New admin receives a password-setup email identical in flow to the employee setup
- Admin can log in with email + password through the same login screen as employees (role is determined server-side)
- Admin accounts also support biometric login on the same flow as employees

### Scenario 7: Admin resets an employee's password
An employee is locked out (too many failed attempts). The admin resets the employee's password from the dashboard. The employee receives a reset link by email and regains access.

**Acceptance criteria**:
- Admin can trigger a password reset for any employee from the employee management section
- Employee receives the reset email and can set a new password
- The old password is immediately invalidated upon reset

### Scenario 8: New employee completes onboarding
After first login, the onboarding overlay appears before the home screen. The employee taps through three slides and taps "Get Started" to reach the home screen.

**Acceptance criteria**:
- Onboarding appears only on the first login, before the home screen
- Three slides presented in order (Record, Review, Sync)
- "Get Started" on slide 3 navigates to home
- Onboarding does not reappear on any subsequent session on the same device

### Scenario 9: Returning user — normal login
A returning employee opens the app. Biometric prompt appears if enabled; otherwise the email/password form loads. No onboarding overlay.

**Acceptance criteria**:
- No onboarding for returning users
- Correct auth method is presented based on device biometric enrollment state
- Home screen loads after authentication

### Scenario 10: Bilingual login and onboarding (Arabic RTL)
A user with Arabic selected sees the login form and onboarding in Arabic with RTL layout.

**Acceptance criteria**:
- All text is in Arabic when Arabic is the active language
- Layout is RTL; input fields, labels, and buttons are correctly mirrored
- Western numerals used throughout

---

## Functional Requirements

### Login Module

#### FR-001: Email and password login
The login screen must accept an email address and a password. Both fields are required. The password field masks input. A submit action attempts authentication against the server.

#### FR-002: Authentication response handling
- Correct credentials → session established; navigate to onboarding (first time) or home
- Wrong credentials → inline error; failed attempt counter incremented
- Account locked → message stating the account is locked and to contact an admin or use "Forgot password?"
- No connection → message indicating offline state; login is not possible without connectivity

#### FR-003: Password setup via email
When an admin creates an account (employee or admin), the system must send a transactional email to the registered address containing a one-time password-setup link. The link must expire 72 hours after dispatch. Following the link must present a form to set a password. The account becomes active only after the password is set.

#### FR-004: Forgot password flow
A "Forgot password?" trigger on the login screen must allow any registered user to request a password reset link sent to their email. The link must expire 1 hour after dispatch. Following the link presents a form to set a new password. The old password and any stored biometric tokens on all devices are immediately invalidated.

#### FR-005: Biometric enrollment prompt
After the first successful email/password login on a device, the app must present a one-time prompt asking whether the user wants to enable biometric login for this device. The prompt must offer "Enable" and "Not now". Dismissing with "Not now" suppresses the prompt; biometric can be enabled later from Settings.

#### FR-006: Biometric authentication
When biometric is enabled on a device, the login screen must present biometric as the primary action. Successful biometric verification establishes a session equivalent to email/password login. Biometric must not be offered on devices with no enrolled biometric hardware or OS-level biometric credentials.

#### FR-007: Biometric fallback
After 3 consecutive biometric failures, the app must automatically present the email/password form. Biometric failures must not contribute to the account lockout counter.

#### FR-008: Biometric management in Settings
The Settings page must include a toggle to enable or disable biometric login for the current device. Enabling requires one successful biometric scan. Disabling removes the stored biometric token from the device immediately.

#### FR-009: Session and logout
Sessions established by biometric or email/password must carry the same expiry and permissions. Logout must revoke the active session server-side and clear all locally stored biometric tokens and session data from the device.

#### FR-010: Account lockout
After 10 consecutive failed password attempts, the account must be locked. A locked account can be unlocked only by the user resetting their own password via the forgot-password flow, or by an admin triggering a password reset from the dashboard. Biometric failures do not count.

#### FR-011: Password rules
Minimum 8 characters. No maximum restriction beyond what prevents database abuse (practical maximum: 128 characters). No character class requirements — length is the enforced constraint.

#### FR-012: Email uniqueness
Each email address must be unique across all accounts (employees and admins share the same namespace). Attempting to register an already-registered email must be rejected with a clear explanation.

#### FR-013: Admin — account creation
From the admin dashboard, an authorized admin must be able to create employee accounts and admin accounts by providing:
- The user's company email address
- Their display name
- Their role (employee or admin)

The system dispatches the password-setup email automatically. No initial password is set by the admin.

#### FR-014: Admin — account management
Admins must be able to:
- View all accounts with their email, display name, role, and account status (pending setup / active / locked)
- Trigger a password reset for any account (sends reset email; immediately invalidates current password)
- Deactivate an account (prevents login without deleting records)
- Reactivate a deactivated account

### Onboarding

#### FR-015: First-run detection
The app must detect whether the current device has shown onboarding. This state is stored locally so no network call is needed.

#### FR-016: Onboarding trigger point
Onboarding must appear immediately after the first login that reaches the home screen, before the home screen is displayed. The biometric enrollment prompt (FR-005) appears after onboarding is completed or skipped.

#### FR-017: Slide content
Exactly three slides:
- **Slide 1 — Record**: Explains the hold-to-record action.
- **Slide 2 — Review**: Explains that AI fills in details and the user must confirm them.
- **Slide 3 — Sync**: Explains offline-first behavior — expenses save locally and sync when online.

#### FR-018: Navigation controls
Each slide must show:
- Forward control (not on last slide)
- Back control (not on first slide)
- Position indicator (e.g., three dots)
- "Skip" on slides 1 and 2
- "Get Started" primary action on slide 3

#### FR-019: Completion persistence
Completing or skipping onboarding writes a flag locally. All subsequent loads suppress the onboarding overlay.

#### FR-020: Bilingual content
All strings — login form, biometric prompts, password setup, and onboarding — must be sourced from the translation system. Arabic and English must both be present. Arabic is the default.

#### FR-021: RTL/LTR layout
Login form, password setup screens, biometric prompts, and onboarding overlay must all mirror correctly for RTL (Arabic) and LTR (English).

#### FR-022: Numeral display
All numerals (lockout countdown, slide count) must be Western numerals. Arabic-Indic numerals must not appear.

#### FR-023: Touch targets
All interactive elements must meet a minimum 44×44 px tap target. Login fields, biometric triggers, and onboarding controls must be accessible to screen readers.

#### FR-024: Offline behavior
Onboarding and the biometric enrollment prompt work offline. Login and password-reset flows require connectivity and must display a clear offline message rather than failing silently.

---

## Key Entities

### User Account
| Field | Description |
|-------|-------------|
| Email | Company email; unique across all accounts; used as login identifier |
| Display name | Full name shown in the app and admin dashboard |
| Role | `employee` or `admin` |
| Password | Hashed; never stored in plain text; set by the user via email link |
| Account status | `pending_setup` → `active` → `locked` / `deactivated` |
| Failed login count | Resets to 0 on any successful login; triggers lockout at 10 |

### Password Setup / Reset Token
| Field | Description |
|-------|-------------|
| Token | One-time, unguessable value sent via email |
| Expiry | 72 hours for initial setup; 1 hour for password reset |
| Consumed | Token is invalidated immediately after use |

### Biometric Enrollment
| Field | Description |
|-------|-------------|
| Scope | Per device — a user may enroll on multiple devices independently |
| Storage | Biometric credential stored in the device secure enclave; server stores an opaque reference token only |
| Revocation | Disabled via Settings, or automatically on password reset / account deactivation |

### Onboarding State
| Field | Description |
|-------|-------------|
| Storage | Local device storage, key `pillars-onboarding-done` |
| Scope | Per device |
| Set when | Onboarding completed or skipped |

---

## Success Criteria

- New employees complete account setup (click email link → set password → log in) in under 3 minutes
- Returning users with biometric enabled complete login in under 2 seconds
- 0 users permanently locked out due to biometric failure — password fallback always available
- New employees complete or skip onboarding in under 60 seconds
- Onboarding never reappears after completion or skip on the same device (100% of repeat sessions)
- All login, password setup, and onboarding text is bilingual and RTL-correct with no hardcoded strings
- Admins can create an account and the employee receives their setup email within 60 seconds
- Password reset link is received and new login completed in under 5 minutes end-to-end

---

## Assumptions

- Email delivery is handled by a transactional email service configured by the system owner; delivery time is outside the app's control but assumed to be under 60 seconds for production environments
- The initial admin account (the system owner) is added directly to the database by the person deploying the app; all subsequent admin and employee accounts are created through the admin dashboard
- Employee self-service password change (while already logged in) is deferred to a future version; password changes currently go through the forgot-password flow
- The device OS handles biometric prompts — the app requests verification but does not implement its own biometric UI
- Biometric enrollment is voluntary; users who decline continue with email/password with no degraded experience
- Existing PIN-based sessions expire on their natural TTL after the migration; no forced re-login is required
- A company using this app assigns each employee a company email address before the admin creates their account

---

## Dependencies

- A transactional email service must be configured and operational before account creation is possible
- Admin dashboard must be extended with account management screens covering both employee and admin roles
- Backend authentication endpoints must support email/password (replacing PIN for all account types)
- i18n translation files must be extended with login, password setup, biometric, and onboarding strings
- Device biometric APIs must be available; the feature must degrade gracefully on devices without biometric hardware

---

## Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Setup email goes to spam | Medium | High | Use reputable transactional email service with proper SPF/DKIM; include clear sender name |
| Employee never sets up password (link ignored or expired) | Medium | Medium | Admin can resend the setup link from the dashboard; 72-hour window is generous |
| Biometric data privacy concerns | Low | High | Biometric data never leaves the device; server stores only an opaque token |
| Admin locked out with no recovery path | Low | High | System owner retains database access to reset any admin account directly |
| Large number of accounts migrating from PIN simultaneously | Medium | Medium | Migration can be phased; existing PIN sessions remain valid until expiry |
| RTL layout issues with email/password fields on older iOS | Low | Low | Test on iOS Safari; use standard HTML input types which browsers handle natively |
