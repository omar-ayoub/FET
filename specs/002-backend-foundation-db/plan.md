# Implementation Plan: Backend Foundation & Database

**Branch**: `002-backend-foundation-db` | **Date**: 2026-03-25 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/002-backend-foundation-db/spec.md`

## Summary

Build the FastAPI 0.130+ backend foundation with Python 3.12+, PostgreSQL 16, and Docker Compose infrastructure. The backend provides: a layered project structure (routers/services/repositories), SQLAlchemy 2.0+ models for 4 tables (employees, expenses, corrections, entity_glossary) using DeclarativeBase with `Mapped[]`/`mapped_column()`, Alembic migrations with rollback support, psycopg 3 async driver with connection pooling (5–20 connections), a health endpoint returning structured status (healthy/degraded/unhealthy), structured JSON logging, Docker Compose with network-isolated database, proper indexes for query patterns, and Pydantic V2 environment validation. This is Module 2 of 11 — backend infrastructure and schema only, no auth or business logic.

## Technical Context

**Language/Version**: Python 3.12+ (async/await, type hints throughout)
**Primary Dependencies**: FastAPI 0.130+ (async endpoints), Pydantic V2 (`BaseModel`, `Field`, `ConfigDict` — V1 syntax banned), SQLAlchemy 2.0+ (DeclarativeBase, `Mapped[]`, `mapped_column()` — legacy `Column()` banned), Alembic (migrations), psycopg 3 (async PostgreSQL driver), uvicorn (ASGI server), structlog (structured logging)
**Storage**: PostgreSQL 16 via psycopg 3 async driver with connection pooling (min 5, max 20 connections). 4 tables: employees, expenses, corrections, entity_glossary
**Testing**: pytest + pytest-asyncio (unit/integration), httpx (async test client for FastAPI), testcontainers-python or Docker-based test DB
**Target Platform**: Linux container (python:3.12-slim), development on Windows/macOS via Docker Compose
**Project Type**: Web service (REST API backend, part of a larger web application with existing React frontend)
**Performance Goals**: Health endpoint < 500ms (healthy) / < 2s (degraded), service ready < 30s from container start, 50+ concurrent DB connections without pool exhaustion, non-AI API responses < 500ms
**Constraints**: No auth (deferred to Module 3), no business logic beyond health check, database on internal-only container network, environment validation at startup with fail-fast on misconfiguration, structured logs only (no plain text)
**Scale/Scope**: Up to 50 active employees, up to 10,000 expenses/month, 4 database tables, 1 API endpoint (health)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Design Check

| Principle | Relevant? | Status | Notes |
|-----------|-----------|--------|-------|
| **I. Offline-First Architecture** | YES | PASS | The `/health` endpoint serves as the PWA's connectivity check (Constitution: "the app MUST ping the server's `/health` endpoint"). This module provides that endpoint. The backend is an enhancement — the frontend operates fully offline without it. No backend dependency for core UX. |
| **II. Human-in-the-Loop Review** | NO | N/A | No AI output in Module 2. Applies starting Module 8. |
| **III. Self-Learning AI** | YES | PASS | The database schema (corrections table, entity_glossary table) is designed to support the three-layer learning loop. Schema includes: correction pairs storage (Layer 1), entity glossary with alias lists and usage frequency (Layer 2), and the data structures needed for dynamic prompt injection (Layer 3). No AI logic implemented — just the data foundation. |
| **IV. Bilingual Arabic/English UX** | NO | N/A | Backend is language-agnostic. Frontend handles all i18n. |
| **V. Audio Format Safety** | NO | N/A | No audio handling in Module 2. ffmpeg added in Module 7. |
| **VI. Idempotent Sync & UUID** | YES | PASS | The expenses table includes `device_uuid` with a UNIQUE constraint and index (FR-004, FR-005). This is the database-side enforcement of idempotent sync. The API behavior (return 200 on duplicate) is deferred to Module 10, but the constraint is established here. |
| **VII. PIN Authentication** | NO | N/A | No auth in Module 2 — endpoints are open. Auth deferred to Module 3. The employees table includes `pin_hash` column for future bcrypt-hashed PINs. |
| **VIII. Strict Tech Stack** | YES | PASS | All choices match constitutional mandates exactly: Python 3.12+, FastAPI 0.130+ with async endpoints, Pydantic V2 only, SQLAlchemy 2.0+ with DeclarativeBase/Mapped[]/mapped_column(), PostgreSQL 16 with psycopg 3 async driver, Docker Compose with python:3.12-slim and postgres:16-alpine. |

**Gate Result**: PASS — All relevant principles satisfied. No violations.

### Post-Design Re-Check

| Principle | Status | Design Artifact |
|-----------|--------|-----------------|
| **I. Offline-First** | PASS | contracts/health-endpoint.md (full endpoint contract for PWA connectivity check, polling behavior documented, consumer notes for frontend). research.md §1 (lifespan pattern for reliable startup). |
| **III. Self-Learning AI** | PASS | data-model.md §3 (corrections table with ai_value/human_value/transcription_context for Layer 1), §4 (entity_glossary with aliases JSONB, usage_count, last_used_at for Layers 2 & 3). research.md §10 (JSONB decision for aliases, type decisions). |
| **VI. Idempotent Sync** | PASS | data-model.md §2 (expenses.device_uuid with UNIQUE constraint, UUID native type, index). research.md §10 (UUID vs TEXT decision with rationale). contracts/migration-conventions.md (migration reversibility ensures constraint is testable). |
| **VIII. Tech Stack** | PASS | research.md §2 (DeclarativeBase with Mapped[]/mapped_column(), no legacy Column()), §3 (psycopg 3 with postgresql+psycopg:// connection string), §5 (pydantic-settings V2 with SettingsConfigDict), §7 (python:3.12-slim + postgres:16-alpine). All constitutional mandates verified against specific design decisions. |

**Post-Design Gate Result**: PASS — No violations. No complexity tracking entries needed.

## Project Structure

### Documentation (this feature)

```text
specs/002-backend-foundation-db/
├── plan.md              # This file
├── spec.md              # Feature specification (complete)
├── research.md          # Phase 0 output (technology research)
├── data-model.md        # Phase 1 output (4 entities with full schema)
├── quickstart.md        # Phase 1 output (developer setup guide)
├── contracts/
│   └── health-endpoint.md   # Health endpoint API contract
├── checklists/
│   └── requirements.md      # Spec quality checklist
└── tasks.md             # Phase 2 output (created by /speckit.tasks — NOT by /speckit.plan)
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI application factory, lifespan, middleware
│   ├── config.py            # Pydantic V2 Settings with env validation
│   ├── database.py          # Async engine, session factory, connection pool
│   ├── logging_config.py    # structlog configuration
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   ├── base.py          # DeclarativeBase, common mixins (TimestampMixin)
│   │   ├── employee.py      # Employee model
│   │   ├── expense.py       # Expense model with device_uuid unique constraint
│   │   ├── correction.py    # Correction model (AI vs human values)
│   │   └── entity_glossary.py  # Entity glossary model (aliases, frequency)
│   │
│   ├── routers/
│   │   ├── __init__.py
│   │   └── health.py        # GET /health endpoint
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   └── health.py        # Health check logic (DB ping, status assembly)
│   │
│   └── repositories/
│       └── __init__.py      # Base repository (future use — empty for Module 2)
│
├── alembic/
│   ├── alembic.ini          # Alembic configuration
│   ├── env.py               # Migration environment (async support)
│   └── versions/
│       └── 001_initial_schema.py  # Initial migration: all 4 tables + indexes
│
├── tests/
│   ├── conftest.py          # Fixtures: test DB, async client, session
│   ├── unit/
│   │   ├── test_config.py       # Environment validation tests
│   │   └── test_models.py       # Model schema verification
│   └── integration/
│       ├── test_health.py       # Health endpoint integration tests
│       └── test_migrations.py   # Migration apply/rollback tests
│
├── Dockerfile               # python:3.12-slim, pip install, uvicorn entrypoint
├── requirements.txt         # Pinned production dependencies
├── requirements-dev.txt     # Test/dev dependencies (pytest, httpx, etc.)
└── pyproject.toml           # Python project metadata, tool configs

# Root-level additions
docker-compose.yml           # App + PostgreSQL 16 services, internal network
docker-compose.override.yml  # Dev overrides: volume mounts, DB port exposure, hot reload
.env.example                 # Template for required environment variables
```

**Structure Decision**: Backend lives in a `backend/` directory at the repo root, alongside the existing `src/` (frontend). This follows the web application pattern established in Module 1's plan ("the backend (Module 6) will be added later in a separate `backend/` directory"). Docker Compose files live at the repo root to orchestrate both frontend and backend services. The `app/` package inside `backend/` uses the routers/services/repositories layered architecture mandated by the spec.

## Complexity Tracking

> No constitution violations detected. Table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *(none)* | — | — |
