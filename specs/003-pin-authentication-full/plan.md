# Implementation Plan: PIN Authentication Full-Stack

**Branch**: `003-pin-authentication-full` | **Date**: 2026-03-25 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/003-pin-authentication-full/spec.md`

## Summary

Implement 4-digit PIN authentication spanning frontend (React login screen with numeric pad, auth context, route protection) and backend (FastAPI login/verify endpoints, bcrypt hashing, JWT tokens via python-jose, IP-based rate limiting in PostgreSQL). Offline-capable: cached non-expired tokens allow app entry when server is unreachable.

## Technical Context

**Language/Version**: Python 3.12 (backend), TypeScript strict (frontend)
**Primary Dependencies**: FastAPI 0.130+, python-jose (JWT), passlib[bcrypt] (hashing), React 18+, react-router-dom
**Storage**: PostgreSQL 16 (rate_limit_attempts table), localStorage (JWT token)
**Testing**: pytest + pytest-asyncio + httpx (backend), Vitest (frontend unit), Playwright (E2E)
**Target Platform**: Mobile PWA (Chrome Android, Safari iOS 16.4+, Chrome Desktop)
**Project Type**: Full-stack web application (PWA + API)
**Performance Goals**: Login flow < 10s end-to-end on mid-range device, API response < 500ms
**Constraints**: Offline-capable (cached token), bilingual RTL/LTR, ≥44×44px tap targets
**Scale/Scope**: Field workers with 4-digit PINs, IP-based rate limiting (5 attempts / 15 min)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Offline-First | ✅ PASS | Cached non-expired JWT allows entry when offline (FR-008). Online verification resumes on next API call. |
| IV. Bilingual Arabic/English UX | ✅ PASS | Login screen uses `t()` for all text, RTL/LTR layout, Western numerals only on PIN pad. |
| VII. PIN Authentication Security | ✅ PASS | bcrypt hashing (passlib), python-jose JWT with 8h expiry, 5 attempts/15min IP rate limit in PostgreSQL. |
| VIII. Strict Tech Stack | ✅ PASS | FastAPI, SQLAlchemy 2.0+ DeclarativeBase, Pydantic V2, psycopg 3, React 18 functional components, Vite, Tailwind CSS 4. |

All gates pass. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/003-pin-authentication-full/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── auth-endpoints.md
│   └── auth-frontend.md
└── tasks.md             # Phase 2 output (created by /speckit.tasks)
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── models/
│   │   ├── employee.py          # Existing — already has pin_hash
│   │   └── rate_limit.py        # NEW — RateLimitAttempt model
│   ├── routers/
│   │   └── auth.py              # NEW — /auth/login, /auth/verify
│   ├── services/
│   │   └── auth.py              # NEW — PIN verification, JWT, rate limiting
│   ├── repositories/
│   │   └── auth.py              # NEW — employee lookup, rate limit CRUD
│   ├── schemas/
│   │   └── auth.py              # NEW — Pydantic request/response models
│   ├── dependencies/
│   │   └── auth.py              # NEW — get_current_employee dependency
│   └── config.py                # MODIFY — add JWT settings
├── alembic/versions/
│   └── 002_add_rate_limit_attempts.py  # NEW migration
└── tests/
    ├── unit/
    │   └── test_auth_service.py
    └── integration/
        └── test_auth_endpoints.py

src/
├── pages/
│   └── LoginPage.tsx            # NEW — PIN pad login screen
├── components/
│   ├── PinPad.tsx               # NEW — numeric keypad component
│   └── ProtectedRoute.tsx       # NEW — auth route wrapper
├── contexts/
│   └── AuthContext.tsx           # NEW — auth state provider
├── services/
│   └── authService.ts           # NEW — API calls for login/verify
├── i18n/
│   ├── locales/
│   │   ├── en/auth.json         # NEW — English auth translations
│   │   └── ar/auth.json         # NEW — Arabic auth translations
└── App.tsx                      # MODIFY — add auth routes
```

**Structure Decision**: Follows existing layered architecture (routers → services → repositories). Frontend adds auth context pattern with protected route wrapper. No new architectural patterns introduced.

## Complexity Tracking

No constitution violations. No complexity justifications needed.
