# Feature Specification: PIN Authentication Full-Stack

**Feature Branch**: `003-pin-authentication-full`
**Created**: 2026-03-25
**Status**: Draft
**Input**: User description: "PIN Authentication Full-Stack — Implement 4-digit PIN authentication spanning frontend and backend."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Field Worker Logs In with PIN (Priority: P1)

A field worker opens the Pillars Voice Ops app and is greeted with a bilingual login screen. They tap the large on-screen numeric pad, enter their 4-digit PIN, and are immediately taken to the home screen where they can begin recording expenses.

**Why this priority**: Authentication is the entry gate to all app functionality. Without it, no other feature is accessible. This is the single most critical flow.

**Independent Test**: Can be fully tested by loading the app, entering a valid PIN on the login screen, and confirming the home dashboard appears — delivering a fully working authentication loop.

**Acceptance Scenarios**:

1. **Given** the app is opened with no active session, **When** the user enters the correct 4-digit PIN and submits, **Then** they are redirected to the home screen and all protected routes are accessible.
2. **Given** the login screen is displayed, **When** the user taps a digit on the numeric pad, **Then** the digit is accepted and the PIN entry indicator updates without displaying the actual digit.
3. **Given** the login screen, **When** the user submits an incorrect PIN, **Then** an error message is shown in the current language (Arabic/English) and the PIN entry is cleared.

---

### User Story 2 - Brute-Force Lockout Protection (Priority: P2)

A field worker (or bad actor) repeatedly enters wrong PINs. After a defined number of consecutive failures, the system blocks further attempts and informs the user they must wait before trying again.

**Why this priority**: Without lockout, a 4-digit PIN (10,000 combinations) is vulnerable to automated guessing. This protects all employees' accounts.

**Independent Test**: Can be fully tested by submitting incorrect PINs repeatedly from the same device/network and verifying the lockout message appears at the threshold, with the remaining wait time displayed.

**Acceptance Scenarios**:

1. **Given** an unauthenticated user, **When** they submit 5 consecutive incorrect PINs within a 15-minute window, **Then** the system rejects all further login attempts from that source for the remainder of the window and displays a static lockout message with the remaining wait duration in minutes (e.g., "Try again in 12 minutes"), refreshed on each retry attempt.
2. **Given** a locked-out user, **When** the lockout window expires, **Then** they can attempt login again with a fresh attempt counter.
3. **Given** a locked-out state exists, **When** the server is restarted, **Then** the lockout is still enforced (state persists across restarts).

---

### User Story 3 - Automatic Session Protection (Priority: P3)

A logged-in field worker's session expires or is invalidated. When they next try to perform an action, the app automatically redirects them to the login screen without showing a raw error.

**Why this priority**: Sessions must have limited lifespans to reduce risk. Silent redirect preserves user experience while enforcing security boundaries.

**Independent Test**: Can be fully tested by simulating an expired session and confirming a protected route automatically redirects to login without an error page.

**Acceptance Scenarios**:

1. **Given** an active session that has expired (8-hour limit), **When** the user attempts to access a protected route, **Then** they are redirected to the login screen with the intended destination preserved for post-login redirect.
2. **Given** the backend returns a 401 response on any API call, **When** this occurs from any screen, **Then** the user is immediately redirected to login without an unhandled error appearing.

---

### User Story 4 - Token Validity Check at App Launch (Priority: P4)

The app silently verifies the stored session token when the app is opened or returns from background, ensuring expired tokens are caught before they cause mid-task failures.

**Why this priority**: Improves reliability by catching stale sessions at app open rather than mid-task.

**Independent Test**: Can be fully tested by storing an expired token and opening the app, confirming the user is redirected to login instead of seeing a broken state.

**Acceptance Scenarios**:

1. **Given** the app is opened with a stored but expired token, **When** the token is verified against the server, **Then** the user is redirected to the login screen.
2. **Given** the app is opened with a valid token, **When** verification succeeds, **Then** the user proceeds directly to the home screen without seeing the login page.

---

### Edge Cases

- What happens when the user enters fewer than 4 digits and attempts to submit? → Submit action is disabled until exactly 4 digits are entered.
- What happens when the device loses connectivity mid-login attempt? → An appropriate offline/network-error message is displayed.
- What happens when the server is unreachable at app launch with a valid cached token? → The user is allowed entry; the cached token's local expiry is used as the authority until connectivity is restored.
- What happens when the PIN pad is used rapidly (double-tap)? → Duplicate digit registrations are prevented.
- What happens when a logged-in user manually deletes their stored token? → The next protected route access redirects to login.
- What happens with simultaneous login attempts from multiple IP addresses? → Each IP is rate-limited independently.
- What happens when a locked-out user tries to access the app from a different network? → The lock is per-IP; a different IP starts with a fresh counter.

## Requirements *(mandatory)*

### Functional Requirements

**Frontend**

- **FR-001**: The login screen MUST display a numeric PIN pad with digits 0–9, a clear/backspace action, and a submit action, rendered in the current language (Arabic or English) with RTL/LTR layout applied correctly.
- **FR-002**: All PIN pad buttons MUST have a minimum tap target size that meets mobile accessibility standards (≥ 44×44px).
- **FR-003**: The PIN entry indicator MUST show the count of digits entered without revealing the actual digit values.
- **FR-004**: The login screen MUST NOT echo or expose the PIN value in any visible UI, browser console, or network request beyond the secure transmission to the server.
- **FR-005**: Upon successful authentication, the app MUST persist the session credential in client storage and redirect the user to the intended destination (or home screen if no destination is queued).
- **FR-006**: All protected routes MUST redirect unauthenticated users to the login screen, preserving the originally requested path for post-login redirect.
- **FR-007**: Any 401 response received from the backend on any screen MUST trigger an automatic redirect to the login screen.
- **FR-008**: The app MUST verify the stored session credential against the server at launch before granting access to protected routes. If the server is unreachable (offline), a locally non-expired cached credential MUST be treated as valid and the user allowed entry; online verification resumes on the next API call.

**Backend**

- **FR-009**: The system MUST expose a login endpoint that accepts a 4-digit PIN and, on success, returns a time-limited session credential along with the authenticated employee's identity.
- **FR-010**: Employee PINs MUST be stored in hashed, non-reversible form; plain-text PINs MUST never be stored or appear in logs.
- **FR-011**: PIN comparison MUST be performed in a timing-safe manner that prevents attackers from inferring correctness from response time differences.
- **FR-012**: Session credentials MUST expire 8 hours after issuance.
- **FR-013**: The system MUST track failed login attempts per originating IP address and block further attempts after 5 failures within any rolling 15-minute window, returning a "too many requests" response with the remaining wait duration in seconds. The frontend MUST display this as a static human-readable message (e.g., "Try again in 12 minutes"), refreshed on each retry.
- **FR-014**: Rate-limit state MUST be stored in the PostgreSQL database (no additional service required) and survive server restarts.
- **FR-015**: The system MUST expose a token-verification endpoint that reports whether a given session credential is currently valid and unexpired.
- **FR-016**: All protected endpoints MUST reject requests that do not include a valid, unexpired session credential and return an "unauthorized" response.
- **FR-017**: Error responses for failed authentication MUST NOT include the submitted PIN or any derivative thereof.
- **FR-019**: The system MUST emit structured log events for: successful login (employee identity + IP), failed login attempt (IP + attempt count), and lockout trigger (IP + window start time). The PIN value MUST never appear in any log entry.
- **FR-018**: All authentication endpoint request and response payloads MUST conform to strictly validated schemas with explicit field types.

### Key Entities

- **Session Credential**: A time-limited, cryptographically signed token issued upon successful login. Contains the authenticated employee's identity and expiry time. Not stored server-side after issuance.
- **Employee**: An existing entity (from Module 2). This module adds a `pin_hash` field to the employee record via a new database migration. The employee record is the authority for authentication.
- **Rate-Limit Record**: Tracks the number of failed login attempts per IP address within a rolling time window. Stored as rows in the PostgreSQL database (same instance as Module 2) to survive server restarts without requiring an additional service.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A field worker can complete the full login flow (open app → enter PIN → reach home screen) in under 10 seconds on a mid-range mobile device on a typical mobile network.
- **SC-002**: After 5 consecutive failed login attempts, the system enforces the lockout within the same request — no additional attempt succeeds during the lockout window.
- **SC-003**: Lockout state is maintained after a server restart; a user locked out before the restart remains locked out for the remainder of their window.
- **SC-004**: 100% of protected routes redirect unauthenticated users to the login screen with no accessible unprotected state.
- **SC-005**: An expired session causes an automatic redirect to login within one user action — users never see a raw technical error page.
- **SC-006**: The login screen renders correctly in both Arabic (RTL) and English (LTR) layouts with no visual breakage.
- **SC-007**: No authentication-related error response or log entry contains any portion of the submitted PIN value.

## Assumptions

- Employees already exist in the database (seeded or created via a separate admin process not part of this module).
- Each employee record has a unique, individually hashed PIN (not a shared PIN across all employees).
- Rate limiting is enforced per originating IP address; per-employee lockout is not required at this stage.
- Client-side session storage (localStorage) is acceptable per the project constitution for storing the session credential.
- Session refresh / silent re-authentication is out of scope for this module.
- Admin PIN management (create/update/reset PIN) is out of scope for this module.

## Dependencies

- **Module 1** (Frontend PWA Shell): Auth routes integrate with the existing route structure and BaseLayout. The language setting (`pillars-lang`) and i18n infrastructure are available.
- **Module 2** (Backend Foundation): The `employees` table exists; the backend layered architecture (routers → services → repositories) is in place and the health endpoint is operational. This module extends the employees table by adding a `pin_hash` column via a new Alembic migration.

## Clarifications

### Session 2026-03-25

- Q: What backend should store rate-limit state? → A: PostgreSQL (existing DB); a dedicated `rate_limit_attempts` table, no additional service needed.
- Q: Does the `employees` table already have a `pin_hash` column from Module 2? → A: No — Module 3 adds `pin_hash` to the `employees` table via a new Alembic migration.
- Q: If the server is unreachable at app launch, should a cached non-expired token grant access? → A: Yes — allow entry with cached token; resume online verification on next API call.
- Q: Should auth events be logged for observability/incident response? → A: Yes — log successful login, failed attempt (with count), and lockout trigger at INFO/WARNING; PIN never logged.
- Q: Should the lockout remaining-time display be a live countdown or a static message? → A: Static message (e.g., "Try again in 12 minutes"), refreshed on each retry attempt.

## Out of Scope

- Biometric authentication (fingerprint, Face ID)
- Multi-factor authentication
- Social/OAuth login
- Admin UI for PIN management
- Session refresh tokens
- Per-device session management
- Employee registration or onboarding
