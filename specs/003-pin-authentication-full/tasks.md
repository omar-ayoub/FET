# Tasks: PIN Authentication Full-Stack

**Input**: Design documents from `/specs/003-pin-authentication-full/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Not explicitly requested in the feature specification. Test tasks are omitted.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install new dependencies and create project scaffolding for auth feature

- [X] T001 Add `python-jose[cryptography]>=3.3.0` and `passlib[bcrypt]>=1.7.4` to `backend/requirements.txt`
- [X] T002 Add i18n auth namespace files: `src/i18n/locales/en/auth.json` and `src/i18n/locales/ar/auth.json` with all keys from auth-frontend contract
- [X] T003 Add JWT-related settings (`PILLARS_SECRET_KEY`, `PILLARS_JWT_EXPIRY_HOURS`) to `backend/app/config.py` using Pydantic V2 BaseSettings

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database migration, core auth service, and auth dependency — MUST complete before any user story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Create `RateLimitAttempt` model in `backend/app/models/rate_limit.py` using SQLAlchemy 2.0+ DeclarativeBase with composite index on (ip_address, attempted_at)
- [X] T005 Create Alembic migration `backend/alembic/versions/002_add_rate_limit_attempts.py` for the `rate_limit_attempts` table
- [X] T006 Create Pydantic V2 request/response schemas (`LoginRequest`, `LoginResponse`, `TokenVerifyResponse`, `AuthErrorResponse`) in `backend/app/schemas/auth.py`
- [X] T007 Create auth repository in `backend/app/repositories/auth.py` with: `find_active_employees()`, `count_recent_attempts(ip, window)`, `record_failed_attempt(ip)`, `clear_attempts(ip)`, `prune_expired_attempts(window)`
- [X] T008 Create auth service in `backend/app/services/auth.py` with: `authenticate_by_pin(pin, ip, session)` (bcrypt verify against all active employees, timing-safe), `create_token(employee)` (JWT HS256, 8h expiry), `verify_token(token)` (decode + validate), `check_rate_limit(ip, session)`, structured logging via structlog
- [X] T009 Create `get_current_employee` FastAPI dependency in `backend/app/dependencies/auth.py` — extracts Bearer token, decodes JWT, loads employee, confirms `is_active`, raises 401 on failure

**Checkpoint**: Foundation ready — auth service can authenticate, issue tokens, and protect endpoints

---

## Phase 3: User Story 1 — Field Worker Logs In with PIN (Priority: P1) 🎯 MVP

**Goal**: A field worker enters a 4-digit PIN on a bilingual numeric pad and reaches the home screen

**Independent Test**: Open app → redirected to `/login` → enter valid PIN → home screen appears

### Implementation for User Story 1

- [X] T010 [US1] Create auth router in `backend/app/routers/auth.py` with `POST /auth/login` endpoint (validate PIN, check rate limit, authenticate, return JWT) and `GET /auth/verify` endpoint (validate token, return employee info)
- [X] T011 [US1] Register auth router in `backend/app/main.py` with prefix `/auth`
- [X] T012 [P] [US1] Create `src/services/authService.ts` — API client functions: `loginWithPin(pin)`, `verifyToken(token)`, typed responses matching backend contract
- [X] T013 [P] [US1] Create `src/components/PinPad.tsx` — 3×4 CSS Grid numeric pad (1-9, clear, 0, submit), ≥44×44px tap targets, PIN indicator (●/○), logical properties for RTL, `t()` for all labels, debounce for rapid taps
- [X] T014 [US1] Create `src/contexts/AuthContext.tsx` — AuthProvider with `{ employee, token, isAuthenticated, isLoading, login, logout }`, localStorage persistence (`pillars-auth-token`, `pillars-auth-employee`, `pillars-auth-expiry`), token verification on mount
- [X] T015 [US1] Create `src/components/ProtectedRoute.tsx` — wraps routes, redirects unauthenticated users to `/login` preserving intended path in `location.state.from`
- [X] T016 [US1] Create `src/pages/LoginPage.tsx` — uses PinPad, calls `login()` from AuthContext, displays error messages (invalid PIN, network error) in current language, redirects to `location.state.from` or `/` on success
- [X] T017 [US1] Update `src/App.tsx` — wrap app in AuthProvider, add `/login` route to LoginPage, wrap existing routes (`/`, `/expenses`, `/record`, `/settings`) in ProtectedRoute

**Checkpoint**: Full login loop works — enter PIN → get token → see home screen. All protected routes redirect to login.

---

## Phase 4: User Story 2 — Brute-Force Lockout Protection (Priority: P2)

**Goal**: After 5 failed PINs from the same IP within 15 minutes, further attempts are blocked with a human-readable wait message

**Independent Test**: Submit 5 wrong PINs → 6th attempt shows lockout message with remaining minutes → wait for window expiry → can try again

### Implementation for User Story 2

- [X] T018 [US2] Integrate rate limiting into `POST /auth/login` in `backend/app/routers/auth.py` — check `check_rate_limit()` before authentication, return 429 with `retry_after` seconds on lockout, clear attempts on successful login
- [X] T019 [US2] Update `src/pages/LoginPage.tsx` to handle `rate_limited` error from AuthContext — display static lockout message with remaining minutes using `t('auth:rate_limited', { minutes })`, refresh on each retry
- [X] T020 [US2] Add structured log events in `backend/app/services/auth.py` for: `auth_login_failed` (WARNING, ip + attempt count), `auth_lockout_triggered` (WARNING, ip + window start)

**Checkpoint**: Rate limiting enforced — 5 failures lock IP, message shown, state persists in PostgreSQL across restarts

---

## Phase 5: User Story 3 — Automatic Session Protection (Priority: P3)

**Goal**: Expired or invalidated sessions automatically redirect to login without showing raw errors

**Independent Test**: Simulate expired session → access protected route → automatically redirected to login with return path preserved

### Implementation for User Story 3

- [X] T021 [US3] Create HTTP client wrapper in `src/services/apiClient.ts` — fetch wrapper that intercepts all 401 responses, triggers `logout()` from AuthContext, preserves current path for post-login redirect
- [X] T022 [US3] Update `src/contexts/AuthContext.tsx` to expose a `logout` callback that clears localStorage keys (`pillars-auth-token`, `pillars-auth-employee`, `pillars-auth-expiry`) and redirects to `/login`
- [X] T023 [US3] Protect existing backend endpoints (health endpoint excluded) with `get_current_employee` dependency in relevant routers

**Checkpoint**: Any 401 response from any screen triggers seamless redirect to login

---

## Phase 6: User Story 4 — Token Validity Check at App Launch (Priority: P4)

**Goal**: App silently verifies stored token at launch, redirecting to login if expired/invalid, or proceeding directly if valid

**Independent Test**: Store expired token → open app → redirected to login. Store valid token → open app → proceed to home screen without login flash.

### Implementation for User Story 4

- [X] T024 [US4] Update token verification logic in `src/contexts/AuthContext.tsx` — on mount: if online call `GET /auth/verify`, if offline check local expiry from `pillars-auth-expiry`; show loading state during verification
- [X] T025 [US4] Handle offline scenario in `src/contexts/AuthContext.tsx` — if server unreachable and local token not expired, allow entry; resume online verification on next API call
- [X] T026 [US4] Add `isLoading` guard in `src/components/ProtectedRoute.tsx` — show nothing (or splash) while AuthContext is verifying token, prevent flash of login page

**Checkpoint**: App launch is smooth — valid tokens proceed directly, expired tokens redirect, offline with valid cache is allowed

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Edge cases, security hardening, and cross-story improvements

- [X] T027 [P] Handle edge case: submit disabled until exactly 4 digits entered in `src/components/PinPad.tsx`
- [X] T028 [P] Handle edge case: network error message display on login screen when server unreachable in `src/pages/LoginPage.tsx`
- [X] T029 [P] Ensure PIN never appears in logs, error responses, or browser console — audit `backend/app/services/auth.py`, `backend/app/routers/auth.py`, and `src/services/authService.ts`
- [X] T030 [P] Add `auth_login_success` structured log event (INFO: employee_id, employee_name, ip_address) in `backend/app/services/auth.py`
- [X] T031 Run quickstart.md validation — seed test employee, test login flow, verify rate limiting, verify token verification

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Phase 2 — delivers MVP login flow
- **User Story 2 (Phase 4)**: Depends on Phase 3 (rate limiting integrates into login endpoint)
- **User Story 3 (Phase 5)**: Depends on Phase 3 (requires AuthContext and ProtectedRoute)
- **User Story 4 (Phase 6)**: Depends on Phase 3 (extends AuthContext verification logic)
- **Polish (Phase 7)**: Depends on Phases 3–6

### Within Each User Story

- Backend before frontend (API must exist for frontend to call)
- Models → Repositories → Services → Routers → Frontend components
- Core implementation before integration

### Parallel Opportunities

**Phase 1**: T001, T002, T003 can all run in parallel
**Phase 2**: T004+T005 (model+migration) sequential; T006, T007, T008, T009 can proceed after T004
**Phase 3**: T012 and T013 can run in parallel (different files); T010+T011 sequential (router+registration)
**Phase 4**: US2 depends on US1 login endpoint existing
**Phase 5 & 6**: US3 and US4 can run in parallel after US1 (independent concerns)
**Phase 7**: All T027–T030 can run in parallel

---

## Parallel Example: User Story 1

```bash
# Backend (sequential):
Task T010: "Create auth router with /auth/login and /auth/verify"
Task T011: "Register auth router in main.py"

# Frontend (parallel after backend):
Task T012: "Create authService.ts API client"
Task T013: "Create PinPad.tsx numeric pad component"

# Frontend (sequential, depends on T012+T013):
Task T014: "Create AuthContext.tsx"
Task T015: "Create ProtectedRoute.tsx"
Task T016: "Create LoginPage.tsx"
Task T017: "Update App.tsx with auth routes"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test full login loop end-to-end
5. Deploy/demo if ready — field worker can log in with PIN

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add User Story 1 → Login works → **MVP!**
3. Add User Story 2 → Brute-force protection → Security hardened
4. Add User Story 3 → Session protection → No raw errors
5. Add User Story 4 → App launch verification → Smooth UX
6. Polish → Edge cases, logging, audit

---

## Notes

- `pin_hash` column already exists on `employees` table from Module 2 — no migration needed for it
- Rate limit state in PostgreSQL (not Redis) — survives restarts, no extra infrastructure
- bcrypt PIN verification iterates all active employees (no indexed lookup possible with salted hashes) — acceptable for small employee count
- JWT is stateless (not stored server-side) — simplifies architecture but means no server-side revocation
- Offline token validation uses local expiry timestamp, not server verification
