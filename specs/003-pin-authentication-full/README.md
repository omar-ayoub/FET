# Module 3: PIN Authentication Full-Stack — Implementation Record

This document captures what was built, what was tested, and key decisions for the PIN authentication module.

---

## What Was Built

### Phase 1 — Setup (T001–T003)

| File | Purpose |
|------|---------|
| `backend/requirements.txt` | Added `python-jose[cryptography]>=3.3.0` (JWT) and `passlib[bcrypt]>=1.7.4` (PIN hashing) |
| `backend/app/config.py` | Added `secret_key` (required, JWT signing) and `jwt_expiry_hours` (default 8) settings |
| `src/i18n/locales/en.json` | Added `auth` namespace: login_title, enter_pin, submit, clear, invalid_pin, rate_limited, network_error, session_expired |
| `src/i18n/locales/ar.json` | Arabic translations for all `auth` namespace keys |

### Phase 2 — Foundational Infrastructure (T004–T009)

| File | What it implements |
|------|-------------------|
| `backend/app/models/rate_limit.py` | `RateLimitAttempt` model (SQLAlchemy 2.0+ DeclarativeBase): `id`, `ip_address` (String 45), `attempted_at` (TIMESTAMP WITH TZ). Composite index on `(ip_address, attempted_at)`. |
| `backend/alembic/versions/002_add_rate_limit_attempts.py` | Migration creating `rate_limit_attempts` table with composite index. Revises: 001. |
| `backend/app/schemas/auth.py` | Pydantic V2 schemas: `LoginRequest` (4-digit PIN regex), `LoginResponse` (JWT + employee info), `TokenVerifyResponse`, `AuthErrorResponse` (with optional `retry_after`). |
| `backend/app/repositories/auth.py` | `AuthRepository`: `find_active_employees()`, `count_recent_attempts()`, `record_failed_attempt()`, `clear_attempts()`, `prune_expired_attempts()`. All datetime operations use `timezone.utc`. |
| `backend/app/services/auth.py` | `AuthService`: `authenticate_by_pin()` (iterates active employees with timing-safe bcrypt verify), `create_token()` (HS256 JWT, 8h expiry), `verify_token()`, `check_rate_limit()` (5 attempts/15 min per IP). Structured logging via structlog. |
| `backend/app/dependencies/auth.py` | `get_current_employee()` FastAPI dependency: extracts Bearer token, decodes JWT, loads employee, confirms `is_active`, raises 401 on failure. |

### Phase 3 — User Story 1: Login Flow (T010–T017)

| File | What it implements |
|------|-------------------|
| `backend/app/routers/auth.py` | `POST /auth/login` (validate PIN, check rate limit, authenticate, return JWT) and `GET /auth/verify` (validate token, return employee info). IP detection via `X-Forwarded-For` with fallback. |
| `backend/app/main.py` | Auth router registered with prefix `/auth`. |
| `src/services/authService.ts` | Typed API client: `loginWithPin(pin)`, `verifyToken(token)`. Base URL from `VITE_API_BASE_URL` or `http://localhost:8000`. |
| `src/components/PinPad.tsx` | 3x4 CSS Grid numeric pad (1-9, clear, 0, submit). All buttons >= 44x44px. PIN indicator with filled/empty circles. Uses `t()` for all labels. Logical properties for RTL. |
| `src/contexts/AuthContext.tsx` | `AuthProvider` + `useAuth()` hook. State: employee, token, isAuthenticated, isLoading. Methods: `login(pin)`, `logout()`. localStorage persistence. Token verification on mount (online: `/auth/verify`, offline: local expiry check). |
| `src/components/ProtectedRoute.tsx` | Route wrapper: redirects unauthenticated users to `/login` preserving intended path in `location.state.from`. |
| `src/pages/LoginPage.tsx` | Login page: uses PinPad, calls `login()` from AuthContext, displays bilingual error messages (invalid PIN, network error, rate limited). |
| `src/App.tsx` | Wrapped in `AuthProvider`. `/login` route (public). All other routes (`/`, `/expenses`, `/record`, `/settings`) wrapped in `ProtectedRoute`. |

### Phase 4 — User Story 2: Brute-Force Lockout (T018–T020)

Rate limiting integrated into `POST /auth/login`: checks `check_rate_limit()` before authentication, returns HTTP 429 with `retry_after` seconds. Frontend displays static lockout message with remaining minutes, refreshed on each retry. Structured log events: `auth_login_failed` (WARNING), `auth_lockout_triggered` (WARNING).

### Phase 5 — User Story 3: Session Protection (T021–T023)

| File | What it implements |
|------|-------------------|
| `src/services/apiClient.ts` | Generic API wrapper: auto-attaches Bearer token, catches 401 globally, triggers logout + redirect to `/login` with return path preserved. |

### Phase 6 — User Story 4: Token Verification at Launch (T024–T026)

Implemented in `AuthContext.tsx`: on mount, loads auth from localStorage. If token exists — online: calls `GET /auth/verify`; offline: checks local expiry. Sets `isLoading = false` when complete. `ProtectedRoute` shows nothing while loading.

---

## Database Changes

### New Table: `rate_limit_attempts`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `ip_address` | VARCHAR(45) | NOT NULL |
| `attempted_at` | TIMESTAMP WITH TZ | NOT NULL, server_default=now() |

**Index**: Composite on `(ip_address, attempted_at)` for efficient window queries.

### Modified Table: `employees`

The `pin_hash` column (VARCHAR 255) already exists from Module 2. No schema changes needed.

---

## Test Results

### Backend (60 tests — all passing)

```
tests/integration/test_health.py ........... (11)
tests/integration/test_migrations.py .......... (10)
tests/unit/test_config.py ........... (11)
tests/unit/test_models.py ............................ (28)
======================== 60 passed in 4.98s =========================
```

Migration tests updated to expect 5 tables (added `rate_limit_attempts`).

### Frontend (8 tests — all passing)

```
tests/integration/LanguageSwitcher.test.tsx (4 tests)
tests/unit/HomePage.test.tsx (4 tests)
======================== 8 passed =========================
```

---

## Bug Fixes During Review

1. **Duplicate methods in `backend/app/repositories/auth.py`**: `clear_attempts()` and `prune_expired_attempts()` were defined twice. The second `prune_expired_attempts()` used `datetime.now()` (naive, local time) instead of `datetime.now(timezone.utc)`, causing incorrect cutoff calculations. Fixed by removing the duplicate definitions, keeping only the correct UTC versions.

2. **Unused imports in `backend/app/repositories/auth.py`**: Removed `text as sa_text` and `Mapped` imports that were not used.

3. **Migration test assertions**: Updated `test_migrations.py` to expect 5 tables instead of 4, accounting for the new `rate_limit_attempts` table.

---

## Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **bcrypt + iterate all employees** | bcrypt hashing prevents indexed PIN lookup. Iterating active employees with timing-safe comparison satisfies FR-011. Acceptable for small employee counts. |
| **JWT (stateless, not stored server-side)** | Simplifies architecture — no session table needed. 8-hour expiry per FR-012. |
| **IP-based rate limiting in PostgreSQL** | Survives server restarts (FR-014). No Redis or additional service required. On-write pruning keeps table small. |
| **localStorage for token** | Required for offline expiry check (FR-008). Acceptable per project constitution. |
| **Custom PinPad (not native input)** | Ensures >= 44x44px tap targets (FR-002), prevents PIN echo, works consistently across mobile browsers. |

---

## Contracts

- [`contracts/auth-endpoints.md`](contracts/auth-endpoints.md) — Backend API contract (POST /auth/login, GET /auth/verify)
- [`contracts/auth-frontend.md`](contracts/auth-frontend.md) — Frontend contract (routes, AuthContext, localStorage keys, i18n keys)
