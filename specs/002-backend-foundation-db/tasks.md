# Tasks: Backend Foundation & Database

**Input**: Design documents from `/specs/002-backend-foundation-db/`
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Included — the plan.md project structure explicitly defines test files, and success criteria (SC-003, SC-004, SC-007, SC-008) require automated verification.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app with backend**: `backend/` at repository root alongside existing `src/` (frontend)
- Docker Compose files at repo root

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Create backend directory structure, Python project metadata, and dependency manifests

- [X] T001 Create backend directory structure with all subdirectories: backend/app/, backend/app/models/, backend/app/routers/, backend/app/services/, backend/app/repositories/, backend/alembic/, backend/alembic/versions/, backend/tests/, backend/tests/unit/, backend/tests/integration/
- [X] T002 [P] Create Python project metadata with Python 3.12+ minimum, pytest configuration (asyncio_mode=auto), and tool settings (ruff/mypy if desired) in backend/pyproject.toml
- [X] T003 [P] Create pinned production dependencies: fastapi>=0.130, uvicorn[standard], sqlalchemy[asyncio]>=2.0, psycopg[binary], alembic, pydantic-settings>=2.13, structlog, python-dotenv in backend/requirements.txt
- [X] T004 [P] Create dev/test dependencies: pytest, pytest-asyncio, httpx, testcontainers in backend/requirements-dev.txt
- [X] T005 [P] Create environment variable template with all required (PILLARS_DATABASE_URL, PILLARS_SECRET_KEY) and optional (PILLARS_DB_POOL_SIZE, PILLARS_DB_MAX_OVERFLOW, PILLARS_LOG_LEVEL, PILLARS_APP_VERSION, PILLARS_ENVIRONMENT) vars plus PostgreSQL container vars (POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD) in .env.example
- [X] T006 [P] Create all __init__.py package files for backend/app/__init__.py, backend/app/models/__init__.py, backend/app/routers/__init__.py, backend/app/services/__init__.py, backend/app/repositories/__init__.py, backend/tests/__init__.py, backend/tests/unit/__init__.py, backend/tests/integration/__init__.py
- [X] T007 [P] Update .gitignore with Python-specific ignores: __pycache__/, *.pyc, .venv/, *.egg-info/, .env (not .env.example), .pytest_cache/, .mypy_cache/, .ruff_cache/

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented. Includes environment config, database connectivity, and all 4 SQLAlchemy models (shared across US1 and US2).

**CRITICAL**: No user story work can begin until this phase is complete.

- [X] T008 Implement Pydantic V2 BaseSettings with SettingsConfigDict(env_file=".env", env_prefix="PILLARS_", case_sensitive=False): required fields DATABASE_URL (str) and SECRET_KEY (str); optional fields DB_POOL_SIZE (int, default=5), DB_MAX_OVERFLOW (int, default=15), LOG_LEVEL (str, default="INFO"), APP_VERSION (str, default="0.1.0"), ENVIRONMENT (str, default="development"); add field validators for DB_POOL_SIZE > 0, DB_MAX_OVERFLOW >= 0; instantiate settings as module-level singleton with fail-fast on missing/invalid env vars (FR-007, SC-007) in backend/app/config.py
- [X] T009 Implement async database engine factory: create_async_engine with postgresql+psycopg:// URL from config, pool_size from config (default 5), max_overflow from config (default 15), pool_pre_ping=True, pool_recycle=3600; create async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False); implement get_db async generator dependency (yield session, cleanup on error); export engine creation and disposal functions for lifespan use (FR-006, SC-005) in backend/app/database.py
- [X] T010 Create DeclarativeBase class and TimestampMixin: Base extends DeclarativeBase; TimestampMixin with created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now()) and updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now()); use Mapped[]/mapped_column() exclusively — no legacy Column() syntax in backend/app/models/base.py
- [X] T011 [P] Create Employee model using DeclarativeBase with TimestampMixin: __tablename__="employees"; id: Mapped[int] (PK, auto-increment), pin_hash: Mapped[str] (VARCHAR(255), NOT NULL), name: Mapped[str] (VARCHAR(100), NOT NULL), is_active: Mapped[bool] (NOT NULL, default=True); define relationship to expenses (back_populates) and relationship to corrections (back_populates); no unique constraint on name per data-model.md in backend/app/models/employee.py
- [X] T012 [P] Create Expense model using DeclarativeBase with TimestampMixin: __tablename__="expenses"; create Python enum ExpenseStatus(pending, processing, completed, failed); define PostgreSQL ENUM type expense_status_enum; 15 columns: id (PK), device_uuid (UUID, NOT NULL, UNIQUE — FR-004/Principle VI), employee_id (INTEGER, FK→employees.id, ON DELETE RESTRICT — FR-011), amount (NUMERIC(10,2), NOT NULL — FR-010), currency (VARCHAR(3), NOT NULL, default='EGP'), vendor (VARCHAR(255), nullable), category (VARCHAR(100), nullable), project (VARCHAR(100), nullable), notes (TEXT, nullable), audio_path (VARCHAR(500), nullable), image_path (VARCHAR(500), nullable), raw_transcription (TEXT, nullable), status (expense_status_enum, NOT NULL, default='pending'); define 7 indexes: unique on device_uuid, B-tree on employee_id, B-tree on status, B-tree on created_at, composite (employee_id, status), composite (employee_id, created_at) — FR-005; relationships to employee (back_populates) and corrections (back_populates, via device_uuid) in backend/app/models/expense.py
- [X] T013 [P] Create Correction model using DeclarativeBase (no TimestampMixin — only has created_at, no updated_at): __tablename__="corrections"; 8 columns: id (PK), expense_device_uuid (UUID, FK→expenses.device_uuid, ON DELETE CASCADE — FR-011), field_name (VARCHAR(50), NOT NULL), ai_value (TEXT, NOT NULL), human_value (TEXT, NOT NULL), transcription_context (TEXT, nullable), employee_id (INTEGER, FK→employees.id, ON DELETE RESTRICT), created_at (TIMESTAMP WITH TIME ZONE, server_default=func.now()); B-tree index on expense_device_uuid, B-tree index on employee_id; relationships to expense (via device_uuid, back_populates) and employee (back_populates) in backend/app/models/correction.py
- [X] T014 [P] Create EntityGlossary model using DeclarativeBase (no TimestampMixin — has no updated_at): __tablename__="entity_glossary"; 7 columns: id (PK), field_name (VARCHAR(50), NOT NULL), canonical_value (VARCHAR(255), NOT NULL), aliases (JSONB, NOT NULL, default=[]), usage_count (INTEGER, NOT NULL, default=0), last_used_at (TIMESTAMP WITH TIME ZONE, nullable), is_active (BOOLEAN, NOT NULL, default=True); composite UNIQUE index on (field_name, canonical_value); B-tree index on field_name; no FK relationships (standalone table) in backend/app/models/entity_glossary.py
- [X] T015 Export all models (Base, Employee, Expense, Correction, EntityGlossary) and ExpenseStatus enum from backend/app/models/__init__.py to ensure Alembic autogenerate discovers all tables

**Checkpoint**: Foundation ready — all models defined, DB engine configured, env validation in place. User story implementation can now begin.

---

## Phase 3: User Story 1 — Backend Service Startup and Health Verification (Priority: P1) MVP

**Goal**: A developer starts the backend service and verifies both the application and database are operational via a health check endpoint. This is the foundational capability for all future modules and serves as the PWA connectivity check (Constitution Principle I).

**Independent Test**: Start the service containers, send GET /health, confirm structured response with healthy/degraded/unhealthy status.

### Implementation for User Story 1

- [X] T016 [US1] Implement HealthService class with: async check_db() method that executes `SELECT 1` via the async session to verify database connectivity; determine_status() logic: DB reachable → "healthy"/"connected", DB unreachable → "degraded"/"disconnected", app broken → "unhealthy"/"disconnected"; assemble response dict with status, database, version (from config.APP_VERSION), timestamp (ISO 8601 UTC); handle DB timeout/connection errors gracefully returning degraded (not crashing); ensure healthy response < 500ms and degraded < 2s (SC-002) in backend/app/services/health.py
- [X] T017 [US1] Implement health router: create Pydantic V2 HealthResponse schema (status: Literal["healthy","degraded","unhealthy"], database: Literal["connected","disconnected"], version: str, timestamp: str); define GET /health endpoint injecting HealthService via Depends; return HTTP 200 for healthy/degraded status, HTTP 503 for unhealthy; exclude sensitive internals (pool stats, query latencies, connection strings) per FR-014 in backend/app/routers/health.py
- [X] T018 [US1] Create FastAPI application factory with async lifespan context manager: on startup — initialize structlog (T026), create async engine via database.py, create session factory, store on app.state, log startup (version, address, DB status); on shutdown — dispose async engine, log shutdown; register health router with app.include_router(); set app title, version from config; configure CORS middleware (allow all origins for dev — tighten in future modules); pass log_config=None to prevent uvicorn overwriting structlog config; service must be ready < 30s from start (SC-009) in backend/app/main.py
- [X] T019 [P] [US1] Create base repository package with docstring explaining layered architecture and future use (Module 6+) in backend/app/repositories/__init__.py

**Checkpoint**: Backend service starts, connects to database, and responds to GET /health with structured JSON. PWA connectivity check target operational.

---

## Phase 4: User Story 2 — Database Schema Provisioning via Migrations (Priority: P1)

**Goal**: A developer provisions the complete database schema by running a migration command. All 4 tables with relationships, indexes, and constraints are created. Migrations can be rolled back and re-applied.

**Independent Test**: Run `alembic upgrade head` against a clean database, verify all tables/indexes/constraints exist, run `alembic downgrade base`, verify clean state, re-upgrade to verify idempotency of the migration chain.

### Implementation for User Story 2

- [X] T020 [US2] Configure Alembic: set sqlalchemy.url to empty (overridden in env.py from config), set file_template to %%(rev)s_%%(slug)s for readable filenames, set script_location to alembic (relative to backend/), configure timezone to UTC in backend/alembic.ini
- [X] T021 [US2] Implement async Alembic migration environment: import Base.metadata as target_metadata from app.models; import settings from app.config; override sqlalchemy.url with settings.DATABASE_URL; implement run_migrations_offline() for SQL script generation; implement run_migrations_online() using create_async_engine and connection.run_sync(do_run_migrations); support both online and offline migration modes in backend/alembic/env.py
- [X] T022 [US2] Create Alembic script.py.mako template for auto-generated migration files in backend/alembic/script.py.mako
- [X] T023 [US2] Create initial migration 001_initial_schema: upgrade function creates expense_status_enum PostgreSQL ENUM type ('pending','processing','completed','failed'), then creates employees table (6 columns), expenses table (15 columns with all 7 indexes including composite indexes on (employee_id, status) and (employee_id, created_at), FK to employees with ON DELETE RESTRICT), corrections table (8 columns with 2 B-tree indexes, FK to expenses.device_uuid with ON DELETE CASCADE, FK to employees with ON DELETE RESTRICT), entity_glossary table (7 columns with composite UNIQUE on (field_name, canonical_value) and B-tree on field_name); downgrade function drops all 4 tables in reverse dependency order then drops expense_status_enum type; both functions must be complete and reversible (FR-002, SC-003) in backend/alembic/versions/001_initial_schema.py

**Checkpoint**: Database schema fully provisioned via migration. All 4 tables, all indexes, all constraints, all FK relationships created. Rollback verified.

---

## Phase 5: User Story 3 — Containerized Development Environment (Priority: P2)

**Goal**: A developer clones the repo, copies .env.example to .env, runs `docker compose up`, and the entire backend stack (app + database) starts and communicates. Code changes are reflected without rebuild.

**Independent Test**: On a clean machine with Docker, run `docker compose up -d`, verify GET /health returns healthy, make a code change, verify it's reflected without rebuild.

### Implementation for User Story 3

- [X] T024 [US3] Create backend Dockerfile: FROM python:3.12-slim; set WORKDIR /app; copy requirements.txt → pip install --no-cache-dir; copy requirements-dev.txt → pip install (for test capability in container); copy entire backend/app and backend/alembic directories; create non-root user (appuser); run alembic upgrade head as prestart step; CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]; expose port 8000 in backend/Dockerfile
- [X] T025 [US3] Create docker-compose.yml: api service (build context ./backend, container_name pillars-api, port 8000:8000, env_file .env, depends_on db with condition: service_healthy, healthcheck: curl -f http://localhost:8000/health with interval 30s/timeout 10s/retries 3/start_period 30s, networks: backend-net); db service (image postgres:16-alpine, container_name pillars-db, env POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD from .env, volumes: pgdata:/var/lib/postgresql/data, healthcheck: pg_isready -U pillars with interval 10s/timeout 5s/retries 5, networks: backend-net); network backend-net with internal: true (FR-013); named volume pgdata in docker-compose.yml
- [X] T026 [P] [US3] Create docker-compose.override.yml: api service overrides — volume mount ./backend:/app for live code sync, command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload for hot reload (FR-012); db service overrides — ports: "5432:5432" to expose DB for debugging tools (DBeaver, pgAdmin) in docker-compose.override.yml
- [X] T027 [US3] Create entrypoint/prestart script that runs alembic upgrade head before starting uvicorn, ensuring migrations apply automatically on container startup per quickstart.md in backend/prestart.sh or backend/entrypoint.sh

**Checkpoint**: `docker compose up -d` starts both services, migrations run automatically, health endpoint responds, code changes reflect via hot reload, DB accessible on localhost:5432 for dev tools.

---

## Phase 6: User Story 4 — Structured Logging for Observability (Priority: P2)

**Goal**: All backend operations (startup, shutdown, requests, errors, DB events) emit structured JSON log entries with contextual metadata. Logs are machine-parseable and include timestamp, severity, and request identifiers.

**Independent Test**: Start the service, make requests (health check, invalid path), verify log output contains structured JSON entries with required fields (timestamp, level, event, request_id, path, method, status_code).

### Implementation for User Story 4

- [X] T028 [US4] Implement structlog configuration: configure structlog.configure() with processors [StackInfoRenderer, format_exc_info, TimeStamper(fmt="iso"), add_log_level, JSONRenderer (production) / ConsoleRenderer (development) based on PILLARS_ENVIRONMENT]; configure ProcessorFormatter as stdlib logging formatter so uvicorn/third-party logs are also structured; set stdlib logging level from PILLARS_LOG_LEVEL; provide setup_logging() function called during app lifespan startup (SC-006) in backend/app/logging_config.py
- [X] T029 [US4] Add request logging middleware to FastAPI app: create middleware that generates UUID request_id per request, binds request_id/path/method to structlog context via structlog.contextvars, logs request start and completion (with status_code and duration); ensure error responses include structured error info (type, message, traceback) per acceptance scenario 2 in backend/app/main.py
- [X] T030 [US4] Add structured startup/shutdown log events to lifespan: log on startup — event="service_started", version=config.APP_VERSION, host="0.0.0.0", port=8000, database_status="connected"/"failed"; log on shutdown — event="service_stopped"; add structured log to health service for each DB check result (connected/disconnected with latency) per acceptance scenario 3 in backend/app/main.py and backend/app/services/health.py

**Checkpoint**: All log output is structured JSON (production) or formatted console (development). Every request gets a UUID, every operation is traceable.

---

## Phase 7: User Story 5 — Modular Project Structure for Team Development (Priority: P3)

**Goal**: The backend codebase follows the routers → services → repositories layered architecture with clear import boundaries, enabling concurrent development across future modules.

**Independent Test**: Code review confirming routers only import services (never models/DB directly), services only import repositories (never HTTP/router concerns), repositories only import models/DB.

### Implementation for User Story 5

- [X] T031 [US5] Add layer documentation to each package __init__.py: routers/__init__.py documents "HTTP handling only — import services, not models/DB"; services/__init__.py documents "Business logic — import repositories, not routers/HTTP"; repositories/__init__.py documents "Data access — import models/DB, not services/routers"; verify import directions match contract in contracts/project-structure.md; ensure health feature demonstrates the pattern (router → service → DB session) in backend/app/routers/__init__.py, backend/app/services/__init__.py, backend/app/repositories/__init__.py

**Checkpoint**: Layered architecture verified. New features (Module 3+) can follow the health endpoint pattern: add router → add service → add repository.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Test infrastructure, automated verification of success criteria, and final validation

### Test Infrastructure

- [X] T032 Create test conftest.py: async test database fixture (create test DB or use testcontainers for PostgreSQL), async engine and session fixtures, httpx.AsyncClient fixture pointing at FastAPI app, settings override fixture (test DATABASE_URL, ephemeral SECRET_KEY), database cleanup between tests (rollback or truncate), alembic migration fixture for integration tests in backend/tests/conftest.py

### Unit Tests

- [X] T033 [P] Create unit tests for config validation: test missing PILLARS_DATABASE_URL raises ValidationError with clear message, test missing PILLARS_SECRET_KEY raises ValidationError, test default values applied (DB_POOL_SIZE=5, LOG_LEVEL=INFO), test DB_POOL_SIZE=0 or negative fails validation, test DB_MAX_OVERFLOW negative fails validation, test valid config instantiation succeeds (SC-007) in backend/tests/unit/test_config.py
- [X] T034 [P] Create unit tests for model schema verification: verify employees table has 6 columns with correct types and constraints, verify expenses table has 15 columns with all 7 indexes and FK constraints, verify corrections table has 8 columns with FK to expenses.device_uuid (CASCADE) and employees.id (RESTRICT), verify entity_glossary table has composite UNIQUE on (field_name, canonical_value) and JSONB aliases column, verify ExpenseStatus enum has exactly 4 values, verify TimestampMixin produces correct column definitions (SC-004) in backend/tests/unit/test_models.py

### Integration Tests

- [X] T035 [P] Create integration tests for health endpoint: test GET /health returns 200 with healthy status when DB is up (verify all 4 response fields: status, database, version, timestamp), test response does NOT contain pool stats or connection strings (FR-014), test health response when DB is unreachable returns degraded/disconnected, test response time < 500ms for healthy state (SC-002) in backend/tests/integration/test_health.py
- [X] T036 [P] Create integration tests for migrations: test alembic upgrade head creates all 4 tables on clean DB, test all indexes exist after migration (device_uuid unique, employee_id, status, created_at, composites), test alembic downgrade base removes all tables and enum type cleanly, test re-upgrade head after downgrade succeeds (migration chain idempotency), test inserting duplicate device_uuid is rejected by unique constraint (SC-003, SC-008), test FK constraints work (RESTRICT on employee delete with expenses, CASCADE on expense delete removes corrections) in backend/tests/integration/test_migrations.py

### Final Validation

- [X] T037 Run full quickstart.md validation: clone-to-healthy end-to-end walkthrough (copy .env.example, docker compose up, curl /health, verify response), confirm under 5-minute setup time (SC-001)
- [X] T038 Update CLAUDE.md with Module 2 backend context: add backend tech stack, backend file paths, backend commands (docker compose, alembic, pytest), testing instructions, environment variable documentation

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (Phase 1) completion — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Foundational (Phase 2) — needs config, database, models
- **US2 (Phase 4)**: Depends on Foundational (Phase 2) — needs models and Base.metadata
- **US3 (Phase 5)**: Depends on US1 (Phase 3) — Docker needs a working app to containerize
- **US4 (Phase 6)**: Depends on US1 (Phase 3) — logging integrates into the running FastAPI app
- **US5 (Phase 7)**: Depends on US1 (Phase 3) — verifies the pattern demonstrated by health endpoint
- **Polish (Phase 8)**: Depends on US1–US4 completion — tests verify all stories

### User Story Dependencies

- **US1 (P1)**: Starts after Phase 2 — no dependency on other stories. Delivers the MVP: running backend + health endpoint.
- **US2 (P1)**: Starts after Phase 2 — independent of US1 (models are in Phase 2). Can run in parallel with US1 if desired.
- **US3 (P2)**: Starts after US1 — needs a working app for Docker health check and to verify container startup. Also depends on US2 (migrations run on container start).
- **US4 (P2)**: Starts after US1 — logging middleware hooks into the FastAPI app created in US1. Can run in parallel with US3.
- **US5 (P3)**: Starts after US1 — validates the layered architecture pattern established by the health feature.

### Within Each User Story

- Models before services (Phase 2 handles this globally)
- Services before routers
- Routers before app factory (registration)
- Core implementation before integration/tests

### Parallel Opportunities

**Phase 1 (Setup)**:
```
T002 (pyproject.toml) | T003 (requirements.txt) | T004 (requirements-dev.txt) | T005 (.env.example) | T006 (__init__.py files) | T007 (.gitignore)
```
All 6 tasks can run in parallel after T001 (directory structure).

**Phase 2 (Foundational)**:
```
T011 (Employee model) | T012 (Expense model) | T013 (Correction model) | T014 (EntityGlossary model)
```
All 4 model tasks can run in parallel after T010 (Base/TimestampMixin).

**Phase 3 + Phase 4 (US1 + US2)**:
```
US1: T016 → T017 → T018       US2: T020 → T021 → T022 → T023
     (service → router → app)       (ini → env.py → mako → migration)
```
US1 and US2 can proceed in parallel since both depend only on Phase 2.

**Phase 5 + Phase 6 (US3 + US4)**:
```
US3: T024 → T025 → T026 → T027     US4: T028 → T029 → T030
     (Dockerfile → compose → override → entrypoint)   (structlog → middleware → events)
```
US4 can run in parallel with US3 once US1 is done.

**Phase 8 (Tests)**:
```
T033 (test_config.py) | T034 (test_models.py) | T035 (test_health.py) | T036 (test_migrations.py)
```
All 4 test file tasks can run in parallel after T032 (conftest.py).

---

## Implementation Strategy

### MVP First (US1 Only)

1. Complete Phase 1: Setup (T001–T007)
2. Complete Phase 2: Foundational (T008–T015)
3. Complete Phase 3: US1 — Health Endpoint (T016–T019)
4. **STOP and VALIDATE**: `uvicorn app.main:app --reload`, `curl /health`, verify structured response
5. This delivers: running backend + DB connection + health check = PWA connectivity target

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 (Health) → Test: `curl /health` → MVP delivered
3. Add US2 (Migrations) → Test: `alembic upgrade head && alembic downgrade base && alembic upgrade head`
4. Add US3 (Docker) → Test: `docker compose up -d && curl /health`
5. Add US4 (Logging) → Test: verify JSON log output on requests
6. Add US5 (Structure) → Test: code review of import boundaries
7. Polish: tests, quickstart validation, CLAUDE.md update

### Parallel Team Strategy

With 2 developers after Phase 2:

1. Both complete Setup + Foundational together
2. Once Phase 2 is done:
   - Developer A: US1 (Health) → US3 (Docker) → US5 (Structure)
   - Developer B: US2 (Migrations) → US4 (Logging) → Tests (Phase 8)
3. Stories integrate independently

---

## Requirements Traceability

| Requirement | Task(s) | Verification |
|-------------|---------|--------------|
| FR-001 (Health endpoint) | T016, T017, T018 | T035 |
| FR-002 (Migrations reversible) | T020, T021, T022, T023 | T036 |
| FR-003 (4 tables) | T011, T012, T013, T014 | T034, T036 |
| FR-004 (device_uuid unique) | T012 | T036 |
| FR-005 (Indexes) | T012, T013, T014 | T034, T036 |
| FR-006 (Async pool) | T009 | T035 |
| FR-007 (Env validation) | T008 | T033 |
| FR-008 (Structured logs) | T028, T029, T030 | Manual |
| FR-009 (Docker single command) | T025, T026 | T037 |
| FR-010 (NUMERIC(10,2)) | T012 | T034 |
| FR-011 (Referential integrity) | T012, T013 | T036 |
| FR-012 (Dev hot reload) | T026 | T037 |
| FR-013 (Internal DB network) | T025 | T037 |
| FR-014 (No sensitive health data) | T017 | T035 |

---

## Notes

- [P] tasks = different files, no dependencies on in-progress tasks
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- All models use SQLAlchemy 2.0+ DeclarativeBase with Mapped[]/mapped_column() — no legacy Column() syntax
- All Pydantic models use V2 syntax (BaseModel, Field, ConfigDict) — no V1 syntax
- PostgreSQL connection string format: postgresql+psycopg:// (psycopg 3, NOT asyncpg)
- Expense status uses PostgreSQL native ENUM type (expense_status_enum), not VARCHAR + CHECK
