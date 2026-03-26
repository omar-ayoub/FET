# Research: PIN Authentication Full-Stack

**Feature**: 003-pin-authentication-full | **Date**: 2026-03-25

## Decision 1: JWT Library

**Decision**: python-jose with cryptography backend
**Rationale**: Constitution Principle VII mandates python-jose. Lightweight, well-maintained, supports HS256 for symmetric JWT signing. The `cryptography` backend is more secure than the default `python-ecdsa`.
**Alternatives considered**:
- PyJWT: Popular but constitution explicitly requires python-jose
- authlib: Heavier, unnecessary for simple JWT issuance

## Decision 2: Password Hashing

**Decision**: passlib[bcrypt] with bcrypt backend
**Rationale**: Constitution Principle VII mandates bcrypt. passlib provides timing-safe comparison out of the box via `CryptContext.verify()`, satisfying FR-011. The `$2b$` bcrypt prefix is standard.
**Alternatives considered**:
- bcrypt library directly: Lower-level, no built-in timing-safe wrapper
- argon2: Superior algorithm but constitution mandates bcrypt specifically

## Decision 3: Rate Limit Storage

**Decision**: PostgreSQL table `rate_limit_attempts` with per-row tracking
**Rationale**: Spec clarification (2026-03-25) explicitly chose PostgreSQL over Redis. Survives server restarts (FR-014). No additional infrastructure. Rolling 15-minute window uses timestamp comparison.
**Alternatives considered**:
- Redis: Faster but adds infrastructure dependency; spec explicitly rejected
- In-memory dict: Doesn't survive restarts; violates FR-014

## Decision 4: Rate Limit Query Strategy

**Decision**: Single atomic query per login attempt — count recent failures, insert new attempt, and check threshold in one transaction. Expired entries cleaned up via periodic background task or on-write pruning (delete entries older than 15 minutes during each login attempt).
**Rationale**: Avoids race conditions between concurrent requests from same IP. On-write pruning keeps the table small without needing a separate cron job.
**Alternatives considered**:
- Separate count-then-insert: Race condition between count and insert
- Scheduled cleanup job: Adds complexity; on-write pruning is sufficient at this scale

## Decision 5: JWT Token Storage (Frontend)

**Decision**: localStorage with key `pillars-auth-token`
**Rationale**: Spec assumption explicitly allows localStorage. httpOnly cookies would require same-origin backend, complicating the Docker dev setup. Constitution Principle VII lists both as acceptable. localStorage is simpler for PWA offline scenarios where the token must be readable by JS to check local expiry.
**Alternatives considered**:
- httpOnly cookie: More secure against XSS but token not readable for offline expiry check
- sessionStorage: Clears on tab close; bad UX for field workers

## Decision 6: Frontend Auth Architecture

**Decision**: React Context + ProtectedRoute wrapper component
**Rationale**: Standard React pattern. AuthContext provides `{ employee, token, login, logout, isAuthenticated, isLoading }`. ProtectedRoute checks context and redirects to `/login` preserving the intended path via `location.state`. App launch triggers token verification via `/auth/verify`.
**Alternatives considered**:
- Zustand/Redux: Overkill for single auth state
- Route-level middleware: Not idiomatic React Router v6

## Decision 7: PIN Pad Component Design

**Decision**: Custom CSS Grid numeric pad (3×4 grid + action row) with Tailwind
**Rationale**: Ensures ≥44×44px tap targets (FR-002), bilingual labels via `t()`, RTL-compatible layout using logical properties. No third-party dependency needed.
**Alternatives considered**:
- react-pin-input: Doesn't provide a full numeric pad, just dots
- Native input[type=number]: No custom styling control, inconsistent mobile keyboards

## Decision 8: Employee Lookup for PIN Auth

**Decision**: Iterate all active employees and bcrypt-verify against each, since bcrypt prevents indexed lookup by hash value.
**Rationale**: With a 4-digit PIN (10,000 possible values), multiple employees could share the same PIN. Since bcrypt hashes are salted, you cannot look up by hash. The employee count for a field expense app is small (likely < 100), so iterating is acceptable. PIN uniqueness is NOT enforced — the first matching active employee is authenticated.
**Alternatives considered**:
- Require employee ID + PIN: Better security but spec only mentions PIN entry (no employee ID field). Could be a future enhancement.
- Store PIN prefix for filtering: Leaks information; defeats bcrypt purpose
