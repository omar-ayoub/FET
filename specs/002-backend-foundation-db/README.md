# Module 2: Backend Foundation & Database — Implementation Record

This document captures what was built, what was tested, and how the test suite is structured for the backend foundation module.

---

## What Was Built

### Phase 1 — Project Setup (T001–T007)

| File | Purpose |
|------|---------|
| `backend/pyproject.toml` | Python 3.12+ project metadata, pytest config (`asyncio_mode=auto`), ruff/mypy settings |
| `backend/requirements.txt` | Pinned prod deps: FastAPI 0.130+, SQLAlchemy 2.0+, psycopg 3, Alembic, pydantic-settings 2.13+, structlog |
| `backend/requirements-dev.txt` | Dev/test deps: pytest, pytest-asyncio, httpx, testcontainers |
| `.env.example` | Template for all required and optional environment variables |
| `backend/app/**/__init__.py` | Package files for all layers (models, routers, services, repositories) |
| `.gitignore` | Extended with Python artifacts: `__pycache__/`, `.venv/`, `.pytest_cache/`, `.mypy_cache/`, etc. |

### Phase 2 — Foundational Infrastructure (T008–T015)

| File | What it implements |
|------|-------------------|
| `backend/app/config.py` | Pydantic V2 `BaseSettings` with `env_prefix="PILLARS_"`. Required: `DATABASE_URL`, `SECRET_KEY`. Optional with defaults: `DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=15`, `LOG_LEVEL=INFO`, `APP_VERSION=0.1.0`, `ENVIRONMENT=development`. Field validators enforce `DB_POOL_SIZE > 0` and `DB_MAX_OVERFLOW >= 0`. `is_production` computed property. Fail-fast on startup. |
| `backend/app/database.py` | Async engine with `postgresql+psycopg://`, `pool_pre_ping=True`, `pool_recycle=3600`. `async_sessionmaker` with `expire_on_commit=False`. `get_db` async generator dependency. Engine create/dispose functions for lifespan. |
| `backend/app/models/base.py` | `DeclarativeBase` subclass `Base`. `TimestampMixin` with `created_at` and `updated_at` (both `TIMESTAMP WITH TIME ZONE`, `server_default=func.now()`). All models use `Mapped[]`/`mapped_column()` — no legacy `Column()`. |
| `backend/app/models/employee.py` | `employees` table. 6 columns: `id` (PK auto), `pin_hash` VARCHAR(255), `name` VARCHAR(100), `is_active` BOOLEAN default=True, plus `TimestampMixin`. Relationships to `expenses` and `corrections`. |
| `backend/app/models/expense.py` | `expenses` table. 15 columns including `device_uuid` (UUID, named `UniqueConstraint("uq_expenses_device_uuid")`), `employee_id` (FK→employees RESTRICT), `amount` (NUMERIC(10,2)), `status` (PostgreSQL native ENUM `expense_status_enum`, `server_default='pending'`). 6 indexes: unique on `device_uuid`, B-tree on `employee_id`/`status`/`created_at`, composites on `(employee_id, status)` and `(employee_id, created_at)`. |
| `backend/app/models/correction.py` | `corrections` table. 8 columns. No `TimestampMixin` (only `created_at`, no `updated_at`). FK to `expenses.device_uuid` (CASCADE), FK to `employees.id` (RESTRICT). |
| `backend/app/models/entity_glossary.py` | `entity_glossary` table. 7 columns including `aliases` (JSONB). Composite UNIQUE on `(field_name, canonical_value)`. No FK relationships — standalone lookup table. |
| `backend/app/models/__init__.py` | Exports all models and `ExpenseStatus` enum so Alembic autogenerate discovers all tables. |

### Phase 3 — US1: Health Endpoint (T016–T019)

| File | What it implements |
|------|-------------------|
| `backend/app/services/health.py` | `HealthService` class. `check_db()` executes `SELECT 1` via async session. `determine_status()` returns `healthy/connected`, `degraded/disconnected`, or `unhealthy/disconnected`. Response includes `status`, `database`, `version`, `timestamp` (ISO 8601 UTC). Graceful error handling — DB timeout returns degraded, not crash. |
| `backend/app/routers/health.py` | Pydantic V2 `HealthResponse` schema with `Literal["healthy","degraded","unhealthy"]` and `Literal["connected","disconnected"]`. `GET /health` endpoint. HTTP 200 for healthy/degraded, HTTP 503 for unhealthy. No sensitive data exposed (no pool stats, no connection strings). |
| `backend/app/main.py` | FastAPI app with async lifespan context manager. Startup: init structlog, create async engine, attach to `app.state`, log `service_started` event. Shutdown: dispose engine, log `service_stopped`. CORS middleware (permissive for dev). Request logging middleware with UUID `request_id`, path, method, status, duration bound via `structlog.contextvars`. |

### Phase 4 — US2: Alembic Migrations (T020–T023)

| File | What it implements |
|------|-------------------|
| `backend/alembic.ini` | `sqlalchemy.url` left empty (overridden at runtime). `file_template = %%(rev)s_%%(slug)s`. Timezone UTC. |
| `backend/alembic/env.py` | Async migration environment. Imports `Base.metadata` and `settings`. Sets DB URL from `settings.database_url` **only if not already configured** (allows tests to inject a different URL). Supports both online (`run_migrations_online`) and offline (`run_migrations_offline`) modes. Uses `connection.run_sync(do_run_migrations)`. |
| `backend/alembic/versions/001_initial_schema.py` | Initial migration. **Upgrade**: creates `expense_status_enum` ENUM type via `op.execute("CREATE TYPE ...")` (using `PG_ENUM(..., create_type=False)` in `create_table` to avoid double-creation), then `employees` → `expenses` → `corrections` → `entity_glossary` in dependency order (all 6 indexes on expenses included). **Downgrade**: drops tables in reverse order, then `DROP TYPE expense_status_enum`. Fully reversible. |

### Phase 5 — US3: Docker (T024–T027)

| File | What it implements |
|------|-------------------|
| `backend/Dockerfile` | `python:3.12-slim`. Sets `PYTHONPATH=/app` (required for Alembic to import `app.*`). Non-root `appuser`. Copies app + alembic + tests + pyproject.toml. Installs both `requirements.txt` and `requirements-dev.txt` (enables in-container test runs). Exposes port 8000. |
| `docker-compose.yml` | `api` service (port 8000) + `db` service (`postgres:16-alpine`). Internal `backend-net` network. Named `pgdata` volume. Health checks on both services. `api` sets `TEST_DATABASE_URL` pointing to `pillars_test` DB for test isolation. `api` depends on `db` with `condition: service_healthy`. |
| `docker-compose.override.yml` | Dev overrides: volume mount `./backend:/app` for live code sync. `--reload` flag for hot reload. DB port `5432` exposed for DBeaver/pgAdmin. |
| `backend/prestart.sh` | Runs `alembic upgrade head` before uvicorn starts. Migrations apply automatically on container startup. |

### Phase 6 — US4: Structured Logging (T028–T030)

| File | What it implements |
|------|-------------------|
| `backend/app/logging_config.py` | `structlog.configure()` with processors: `StackInfoRenderer`, `format_exc_info`, `TimeStamper(fmt="iso")`, `add_log_level`. JSON renderer in production, `ConsoleRenderer` in development (detected via `PILLARS_ENVIRONMENT`). `ProcessorFormatter` as stdlib handler so uvicorn logs are also structured. `setup_logging()` called during lifespan startup. |

### Phase 7 — US5: Layered Architecture (T031)

Each package `__init__.py` documents its layer contract:
- `routers/`: HTTP handling only — imports services, not models/DB
- `services/`: Business logic — imports repositories, not routers/HTTP
- `repositories/`: Data access — imports models/DB, not services/routers

---

## Test Suite

### Structure

```
backend/tests/
├── conftest.py                      # Shared fixtures
├── unit/
│   ├── test_config.py               # Config validation (SC-007)
│   └── test_models.py               # Model schema verification (SC-004)
└── integration/
    ├── test_health.py               # Health endpoint (FR-001, SC-002, FR-014)
    └── test_migrations.py           # Migration lifecycle (FR-002, SC-003, SC-008, FR-011)
```

### Fixtures (`conftest.py`)

| Fixture | Scope | Purpose |
|---------|-------|---------|
| `test_engine` | function | Fresh `create_async_engine` per test, disposed after. Uses `TEST_DATABASE_URL` env var or `postgresql+psycopg://test:test@localhost:5433/test_db`. |
| `test_session_factory` | function | `async_sessionmaker` over `test_engine`. `expire_on_commit=False`. |
| `db_session` | function | Clean `AsyncSession` per test. Rolled back after each test for isolation. |
| `clean_db` | function | Drops all tables before + after test via `Base.metadata.drop_all`. |
| `migrated_db` | function | Chains after `clean_db`. Creates all tables via `Base.metadata.create_all` (fast path — no Alembic). Used for health endpoint tests. |
| `override_settings` | function | Saves/restores `os.environ` around a test. Use with `patch.dict` for env var overrides. |
| `async_client` | function | `httpx.AsyncClient` with `ASGITransport(app=app)` — tests FastAPI directly, no server. Depends on `migrated_db`. |
| `mock_health_service` | function | `AsyncMock()` for unit-testing health logic in isolation. |

**Key design notes**:
- Integration tests that exercise Alembic migrations call `alembic.command.upgrade/downgrade` via `await asyncio.to_thread(command.upgrade, cfg, "head")` — running alembic in a thread prevents the conflict between alembic's `asyncio.run()` and pytest-asyncio's running event loop.
- DB inspection inside async tests uses `await conn.run_sync(lambda c: inspect(c).get_columns(...))` — SQLAlchemy's psycopg3 async driver requires all sync calls to happen inside a greenlet context.
- Tests that just need a working DB schema use `migrated_db` which calls `metadata.create_all` directly (faster, no migration overhead).
- Migration tests use `TEST_DATABASE_URL` (a separate `pillars_test` DB) to avoid dropping the main app's tables during `clean_db_for_migrations`.

### Unit Tests

#### `test_config.py` — 10 tests

Tests `app.config.Settings` in isolation using `patch.dict(os.environ, ..., clear=True)` so each test controls the full env.

| Test | What it verifies |
|------|-----------------|
| `test_missing_database_url_raises_validation_error` | `ValidationError` raised with error on `("database_url",)` loc |
| `test_missing_secret_key_raises_validation_error` | `ValidationError` raised with error on `("secret_key",)` loc |
| `test_default_values_applied` | `db_pool_size=5`, `db_max_overflow=15`, `log_level="INFO"`, `app_version="0.1.0"`, `environment="development"` |
| `test_db_pool_size_zero_fails_validation` | `PILLARS_DB_POOL_SIZE=0` → error on `("db_pool_size",)` with "greater than 0" message |
| `test_db_pool_size_negative_fails_validation` | `PILLARS_DB_POOL_SIZE=-5` → same error |
| `test_db_max_overflow_negative_fails_validation` | `PILLARS_DB_MAX_OVERFLOW=-10` → error on `("db_max_overflow",)` with "non-negative" message |
| `test_valid_config_instantiation_succeeds` | All fields set correctly when env is fully populated |
| `test_case_insensitive_environment_variables` | Lowercase `pillars_database_url` accepted (case_sensitive=False) |
| `test_is_production_property_returns_true_for_production` | `ENVIRONMENT=production` → `is_production is True` |
| `test_is_production_property_returns_false_for_non_production` | development/staging/test → `is_production is False` |
| `test_extra_environment_variables_ignored` | Unknown `PILLARS_*` vars don't cause errors (extra="ignore") |

#### `test_models.py` — 28 tests across 6 test classes

Tests SQLAlchemy model definitions using `inspect()` — no database connection needed for most checks (mapper-level introspection). DB-requiring tests use `test_engine` to call `metadata.create_all`, then inspect via `await conn.run_sync(lambda c: inspect(c).get_*(...))`.

**`TestEmployeeModel`**
- Table name is `"employees"`
- Exactly 6 columns with correct names
- Column types: `pin_hash` VARCHAR(255) NOT NULL, `name` VARCHAR(100) NOT NULL, `is_active` NOT NULL
- Has `TimestampMixin` columns (`created_at`, `updated_at`)
- Has `expenses` and `corrections` relationships

**`TestExpenseModel`**
- Table name is `"expenses"`
- Exactly 15 columns
- `device_uuid` is `PG_UUID`, non-nullable (uniqueness enforced via named `UniqueConstraint`)
- `amount` is `NUMERIC(10, 2)`, non-nullable (FR-010)
- Exactly 6 indexes with correct names (`uq_expenses_device_uuid`, `ix_expenses_employee_id`, `ix_expenses_status`, `ix_expenses_created_at`, `ix_expenses_employee_id_status`, `ix_expenses_employee_id_created_at`)
- `employee_id` FK → `employees.id` with `ON DELETE RESTRICT`
- Has `employee` and `corrections` relationships

**`TestExpenseStatusEnum`**
- Exactly 4 values: `pending`, `processing`, `completed`, `failed`
- Default status column `server_default` contains `"pending"` (SQL-level default, not Python-level)

**`TestCorrectionModel`**
- Table name is `"corrections"`
- Exactly 8 columns
- Has `created_at` but NOT `updated_at` (no TimestampMixin)
- FK to `expenses.device_uuid` with `ON DELETE CASCADE`
- FK to `employees.id` with `ON DELETE RESTRICT`
- Has `expense` and `employee` relationships

**`TestEntityGlossaryModel`**
- Table name is `"entity_glossary"`
- Exactly 7 columns
- No FK relationships (standalone table)
- Composite UNIQUE index on `(field_name, canonical_value)`
- `aliases` column is JSONB type

**`TestTimestampMixin`**
- `Employee` and `Expense` both have non-nullable `created_at` and `updated_at`
- `Correction` has `created_at` but not `updated_at`

### Integration Tests

#### `test_health.py` — 11 tests

Uses `async_client` fixture (real FastAPI app via ASGI transport, tables created via `metadata.create_all`).

| Test | FR/SC | What it verifies |
|------|-------|-----------------|
| `test_health_returns_200_when_db_is_connected` | FR-001 | HTTP 200, `status="healthy"`, `database="connected"`, `version` and `timestamp` present |
| `test_health_response_has_all_required_fields` | FR-001 | All 4 fields: `status`, `database`, `version`, `timestamp` |
| `test_health_status_value_is_valid` | — | `status` ∈ `{healthy, degraded, unhealthy}` |
| `test_health_database_value_is_valid` | — | `database` ∈ `{connected, disconnected}` |
| `test_health_timestamp_is_iso8601` | — | `datetime.fromisoformat()` succeeds on the timestamp field |
| `test_health_version_is_non_empty_string` | — | `version` is a non-empty string |
| `test_health_response_does_not_contain_sensitive_data` | FR-014 | None of: `pool_size`, `max_overflow`, `connection_string`, `database_url`, `password`, `username`, `host`, `port`, `pool_stats`, `query_latency` |
| `test_healthy_response_time_under_500ms` | SC-002 | Response completes in < 500ms |
| `test_health_returns_degraded_when_db_unreachable` | — | Mocks `HealthService.check_db` to return `"disconnected"` → HTTP 200 with `status="degraded"` |
| `test_health_returns_degraded_response_time_under_2s` | SC-002 | Degraded path (100ms simulated latency) still responds in < 2000ms |

#### `test_migrations.py` — 10 tests across 4 test classes

Uses `alembic.command.upgrade/downgrade` via `asyncio.to_thread` — tests exercise actual migration scripts, not just ORM metadata. Running alembic in a thread avoids the `asyncio.run()` conflict with pytest-asyncio's event loop.

**`TestMigrationLifecycle`** (FR-002)
- `test_upgrade_creates_all_4_tables`: `upgrade head` on clean DB → exactly 4 tables: `employees`, `expenses`, `corrections`, `entity_glossary`
- `test_downbase_removes_all_tables_cleanly`: `downgrade base` → 0 tables remain
- `test_re_upgrade_after_downgrade_succeeds`: upgrade → downgrade → upgrade → 4 tables (idempotency)

**`TestIndexesAndConstraints`** (FR-005, SC-008)
- `test_all_expenses_indexes_exist`: all 6 index names present after `upgrade head`
- `test_device_uuid_unique_constraint`: raw SQL INSERT of duplicate `device_uuid` → exception with "unique" or "duplicate" in message
- `test_entity_glossary_composite_unique`: raw SQL INSERT of duplicate `(field_name, canonical_value)` → constraint violation

**`TestForeignKeyConstraints`** (FR-011)
- `test_employee_delete_restricted_with_expenses`: `DELETE FROM employees` where employee has expenses → FK violation with "foreign key" or "restrict" in message
- `test_expense_delete_cascades_corrections`: INSERT employee + expense + 2 corrections → `DELETE FROM expenses` → corrections count drops to 0

**`TestExpenseStatusEnum`**
- `test_expense_status_enum_created`: queries `pg_enum` to verify 4 values in `expense_status_enum`
- `test_expense_status_enum_dropped_on_downgrade`: queries `pg_type` after downgrade to verify enum is removed

---

## Requirements Traceability

| Requirement | Implementation | Test |
|-------------|---------------|------|
| FR-001 Health endpoint | `services/health.py`, `routers/health.py`, `main.py` | `test_health.py` (10 tests) |
| FR-002 Reversible migrations | `alembic/versions/001_initial_schema.py` | `TestMigrationLifecycle` (3 tests) |
| FR-003 4 tables | All 4 model files | `test_models.py`, `TestMigrationLifecycle` |
| FR-004 device_uuid unique | `models/expense.py` | `test_device_uuid_unique_constraint` |
| FR-005 Indexes | `models/expense.py` (6 indexes) | `test_expenses_has_6_indexes`, `test_all_expenses_indexes_exist` |
| FR-006 Async pool | `database.py` | health endpoint response time tests |
| FR-007 Env validation | `config.py` | `test_config.py` (11 tests) |
| FR-009 Docker single command | `docker-compose.yml`, `prestart.sh` | Manual (T037) |
| FR-010 NUMERIC(10,2) | `models/expense.py` | `test_amount_column_is_numeric_10_2` |
| FR-011 Referential integrity | FK constraints in models + migration | `TestForeignKeyConstraints` (2 tests) |
| FR-012 Dev hot reload | `docker-compose.override.yml` | Manual (T037) |
| FR-013 Internal DB network | `docker-compose.yml` `internal: true` | Manual (T037) |
| FR-014 No sensitive health data | `routers/health.py` | `test_health_response_does_not_contain_sensitive_data` |
| SC-002 Response time | `services/health.py` | `test_healthy_response_time_under_500ms`, `test_health_returns_degraded_response_time_under_2s` |
| SC-003 Migration idempotency | `alembic/versions/001_initial_schema.py` | `test_re_upgrade_after_downgrade_succeeds` |
| SC-004 Model schema | All model files | `test_models.py` (22 tests) |
| SC-007 Config fail-fast | `config.py` | `test_config.py` missing-field tests |
| SC-008 Unique constraint enforced | `models/expense.py` UNIQUE index | `test_device_uuid_unique_constraint` |

---

## Running Tests

```bash
# All tests (inside container)
docker compose exec api pytest

# Unit tests only (no DB required for most)
docker compose exec api pytest tests/unit/

# Integration tests (requires running DB)
docker compose exec api pytest tests/integration/

# Verbose with test names
docker compose exec api pytest -v

# Specific test file
docker compose exec api pytest tests/unit/test_config.py
docker compose exec api pytest tests/integration/test_health.py
```

For integration tests, the container's PostgreSQL service must be healthy. The `TEST_DATABASE_URL` is set to `postgresql+psycopg://pillars:dev_password@db:5432/pillars_test` in `docker-compose.yml`. The `pillars_test` database must exist (created once with `docker compose exec db createdb -U pillars pillars_test`). When running locally outside Docker, set `TEST_DATABASE_URL` manually to a separate test database to avoid dropping the main app's tables.
