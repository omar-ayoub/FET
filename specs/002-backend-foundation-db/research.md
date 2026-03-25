# Research: Backend Foundation & Database

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25
**Status**: Complete — all areas resolved, no NEEDS CLARIFICATION remaining

---

## 1. FastAPI Application Structure & Lifespan

**Decision**: Use FastAPI's `lifespan` async context manager for startup/shutdown lifecycle. Create async engine and session factory during startup, dispose during shutdown.

**Rationale**: The `@app.on_event("startup")` / `@app.on_event("shutdown")` decorators are deprecated since FastAPI 0.109+. The `lifespan` context manager is the modern replacement — it provides a single function with clear setup/teardown semantics via `yield`, and supports sharing state (like the DB engine) through `app.state`.

**Alternatives Considered**:
- `@app.on_event("startup"/"shutdown")` — Deprecated. Removed in newer Starlette versions.
- Manual engine creation at module level — No cleanup guarantee; testing becomes harder since you can't override the engine.

**Key Pattern**:
```
lifespan(app) → create async engine → create session factory → yield → dispose engine
```

---

## 2. SQLAlchemy 2.0+ DeclarativeBase with Mapped Types

**Decision**: Use `DeclarativeBase` with `Mapped[]` type annotations and `mapped_column()` for all model definitions. No legacy `Column()` syntax.

**Rationale**: SQLAlchemy 2.0's `Mapped[]` / `mapped_column()` pattern provides full type-checker compatibility (mypy/pyright), eliminates the need for `Column(type, ...)` guessing, and aligns with Python's type annotation ecosystem. The constitution explicitly bans legacy `Column()` syntax.

**Alternatives Considered**:
- Legacy `Column()` syntax — Constitutionally banned. Also lacks type-checker integration.
- SQLModel — Merges Pydantic + SQLAlchemy but adds coupling and limits advanced SQLAlchemy features. Not in the constitutional tech stack.

**Key Patterns**:
- `class Base(DeclarativeBase): pass` — single base class
- `id: Mapped[int] = mapped_column(primary_key=True)` — typed columns
- `employee: Mapped["Employee"] = relationship(back_populates="expenses")` — typed relationships
- `expenses: Mapped[list["Expense"]] = relationship(back_populates="employee")` — collection relationships

---

## 3. psycopg 3 Async Driver with Connection Pooling

**Decision**: Use `postgresql+psycopg://` as the SQLAlchemy connection string with `create_async_engine()`. Configure pool with `pool_size=5`, `max_overflow=15`, `pool_pre_ping=True`.

**Rationale**: psycopg 3 (package name: `psycopg[binary]`) is the first DBAPI supported by SQLAlchemy that provides both synchronous and asynchronous APIs from the same package. Using `postgresql+psycopg://` with `create_async_engine()` automatically selects the async dialect. This is constitutionally mandated over `asyncpg`. The `pool_pre_ping=True` option ensures stale connections are detected before use, preventing "connection reset" errors after DB restarts.

**Pool Sizing**:
- `pool_size=5` — base connections (matches spec minimum)
- `max_overflow=15` — total max = 20 (matches spec maximum of 20)
- `pool_pre_ping=True` — validates connections before checkout
- `pool_recycle=3600` — recycle connections after 1 hour to prevent stale long-lived connections

**Alternatives Considered**:
- `asyncpg` (`postgresql+asyncpg://`) — Popular async driver but NOT constitutionally mandated. psycopg 3 is explicitly required.
- `psycopg2` — Synchronous only, legacy. Not compatible with async FastAPI pattern.
- External pooler (PgBouncer) — Overkill for development and the expected scale (50 employees, 10k expenses/month). SQLAlchemy's built-in pool is sufficient.

---

## 4. Async Session Management & Dependency Injection

**Decision**: Use `async_sessionmaker` to create a session factory, inject via FastAPI `Depends()` with an async generator dependency.

**Rationale**: FastAPI's dependency injection system natively supports async generators. Using `yield` in the dependency ensures proper session cleanup (rollback on error, close always). This pattern keeps session lifecycle management centralized and testable — tests can override the dependency with a test database session.

**Key Pattern**:
```
async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
async def get_db() → AsyncGenerator[AsyncSession]:
    async with session_factory() as session:
        yield session
```

`expire_on_commit=False` prevents lazy-load issues in async context where accessing attributes after commit would trigger a synchronous I/O call.

**Alternatives Considered**:
- Manual session creation per request — Error-prone, no guaranteed cleanup.
- Scoped session — Legacy pattern from Flask-SQLAlchemy era, doesn't align with async.
- Middleware-based session — More complex, harder to test, and FastAPI's DI is purpose-built for this.

---

## 5. Pydantic V2 Settings for Environment Validation

**Decision**: Use `pydantic-settings` v2.13+ (separate package) with `BaseSettings` and `SettingsConfigDict`. Validate all env vars at startup with fail-fast behavior.

**Rationale**: Pydantic V2 moved `BaseSettings` to a separate `pydantic-settings` package. `SettingsConfigDict` replaces the nested `class Config`. The settings class validates types, applies defaults, and reads from `.env` files — providing the environment validation required by FR-007. Invalid or missing required vars raise `ValidationError` at import/instantiation time, causing immediate startup failure with clear error messages (SC-007).

**Configuration**:
- `model_config = SettingsConfigDict(env_file=".env", env_prefix="PILLARS_", case_sensitive=False)`
- Required fields: `DATABASE_URL`, `SECRET_KEY`
- Optional with defaults: `DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=15`, `LOG_LEVEL=INFO`, `APP_VERSION`
- Validators for semantic correctness: pool size > 0, port in valid range

**Alternatives Considered**:
- `python-dotenv` only — No type validation, no fail-fast, no structured error messages.
- `environs` — Good library but not Pydantic-native; adds an unnecessary dependency when Pydantic is already required.
- `dynaconf` — Feature-rich but heavy for this use case. Pydantic-settings integrates natively with FastAPI.

---

## 6. Alembic Migrations with Async SQLAlchemy

**Decision**: Configure Alembic with async support using `run_async()` in `env.py`. Database URL read from environment variables (not hardcoded in `alembic.ini`). Single initial migration creates all 4 tables.

**Rationale**: Alembic supports async engines via `connectable.run_async()` wrapper in `env.py`. Reading the DB URL from the environment (via the settings class) ensures the migration tool uses the same configuration as the application, preventing dev/prod drift. A single initial migration for all 4 tables is appropriate because: (a) the tables have foreign key relationships that must exist together, (b) this is the initial schema with no prior state to migrate from, and (c) rollback of the initial migration simply drops all tables.

**Key Configuration**:
- `alembic.ini`: `sqlalchemy.url` left blank — overridden in `env.py` from environment
- `env.py`: Uses `create_async_engine()` with `run_async()` for online migrations
- Auto-generation: `--autogenerate` detects model changes against current DB state
- Rollback: Each migration has both `upgrade()` and `downgrade()` functions

**Alternatives Considered**:
- One migration per table — Adds unnecessary complexity for an initial schema. Foreign key ordering would require careful sequencing. A single migration is atomic and rollback-safe.
- Hardcoded URL in `alembic.ini` — Security risk (credentials in version control) and environment inflexibility.
- Raw SQL migrations (no Alembic) — Loses auto-generation, rollback tracking, and version history.

---

## 7. Docker Compose Architecture

**Decision**: Two-service Docker Compose setup: `api` (python:3.12-slim) + `db` (postgres:16-alpine). Internal-only network for DB. Override file for development.

**Rationale**: Docker Compose provides the single-command orchestration required by FR-009. The database runs on an internal-only network (`internal: true`) per FR-013, with a development override file (`docker-compose.override.yml`) that exposes port 5432 for debugging tools. The override file also adds volume mounts for hot-reload (FR-012).

**Service Configuration**:
- `api`:
  - Image: `python:3.12-slim` (constitutionally mandated)
  - Depends on: `db` (with health check condition)
  - Exposes: port 8000
  - Health check: `curl http://localhost:8000/health`
  - Development: volume mount `./backend:/app` + uvicorn `--reload`
- `db`:
  - Image: `postgres:16-alpine` (constitutionally mandated)
  - Internal network only (not exposed to host by default)
  - Named volume: `pgdata` for data persistence
  - Health check: `pg_isready -U $POSTGRES_USER`
  - Development override: exposes port 5432 for DBeaver/pgAdmin

**Network Architecture**:
- `backend-net`: Internal network connecting api ↔ db
- `frontend-net`: (future) External network for reverse proxy → api
- DB container has NO port mapping in base compose — only in override

**Alternatives Considered**:
- Single container with embedded SQLite — Doesn't match constitutional requirement for PostgreSQL 16. Not representative of production.
- Kubernetes / Docker Swarm — Over-engineered for development. Production deployment is deferred to Module 11.
- `wait-for-it.sh` script — Replaced by Docker Compose `depends_on` with `condition: service_healthy` and PostgreSQL's `pg_isready` health check.

---

## 8. Structured Logging with structlog

**Decision**: Use `structlog` with JSON renderer for production, console renderer for development. Route all logging (including uvicorn) through structlog's processor pipeline.

**Rationale**: FR-008 mandates structured (machine-parseable) logs. structlog provides a processor pipeline that produces consistent JSON output from both application code (via structlog loggers) and third-party libraries (via stdlib logging). The key insight is configuring structlog's `ProcessorFormatter` as the stdlib formatter, so uvicorn's access logs and error logs are also rendered as structured JSON.

**Configuration**:
- Development: `ConsoleRenderer` with colors for human readability
- Production: `JSONRenderer` for machine parsing and log aggregation
- Processors: `add_log_level`, `TimeStamper(fmt="iso")`, `StackInfoRenderer`, `format_exc_info`
- Uvicorn: `log_config=None` to prevent uvicorn from overwriting the logging config
- Request context: Middleware binds `request_id`, `path`, `method` to structlog context

**Log Entry Fields** (SC-006):
- `timestamp` (ISO 8601)
- `level` (debug/info/warning/error/critical)
- `event` (log message)
- `request_id` (UUID, bound per request)
- `path`, `method`, `status_code` (for request logs)
- `exc_info` (for error logs, includes type + message + traceback)

**Alternatives Considered**:
- Python stdlib `logging` with `json` formatter — Works but no processor pipeline, no context binding, more boilerplate.
- `loguru` — Popular but uses a global logger singleton, harder to test and configure consistently across libraries.
- `python-json-logger` — Simpler JSON formatter for stdlib, but lacks structlog's processor pipeline and context binding capabilities.

---

## 9. PostgreSQL Indexing Strategy

**Decision**: B-tree indexes on high-selectivity columns + composite indexes for common query patterns. Partial indexes deferred until query profiling.

**Rationale**: At the expected scale (50 employees, 10k expenses/month), B-tree indexes on frequently filtered columns provide significant query speedup with minimal write overhead. Composite indexes for `(employee_id, status)` and `(employee_id, created_at)` support the two most common query patterns: "show my pending expenses" and "show my expenses for date range."

**Index Plan**:
- `expenses.device_uuid` — UNIQUE index (enforced by unique constraint, FR-004)
- `expenses.employee_id` — FK index (standard practice for join performance)
- `expenses.status` — B-tree (filter by processing state)
- `expenses.created_at` — B-tree (date range queries)
- `expenses.(employee_id, status)` — Composite (employee's expenses by state)
- `expenses.(employee_id, created_at)` — Composite (employee's expenses by date range)
- `corrections.expense_device_uuid` — FK index (lookup corrections for an expense)
- `corrections.employee_id` — FK index (corrections by employee)
- `entity_glossary.field_name` — B-tree (lookup by field type)
- `entity_glossary.(field_name, canonical_value)` — Composite unique (prevent duplicate entries)

**Alternatives Considered**:
- GIN/GiST indexes on JSONB aliases — Premature at this scale. JSONB containment queries on aliases will be infrequent (glossary lookup). Can be added later if needed.
- Partial indexes (e.g., `WHERE status = 'pending'`) — Useful optimization but premature. Add when query profiling identifies slow queries.
- Hash indexes — Only useful for exact equality. B-tree supports both equality and range queries.

---

## 10. PostgreSQL Type Decisions

### Monetary Amounts

**Decision**: `NUMERIC(10, 2)` for monetary amounts.

**Rationale**: `NUMERIC` (PostgreSQL's arbitrary-precision type) prevents floating-point arithmetic errors (FR-010). 10 digits total with 2 decimal places supports amounts up to 99,999,999.99, which is more than sufficient for expense tracking. This maps to SQLAlchemy's `Numeric(precision=10, scale=2)`.

**Alternatives Considered**:
- `FLOAT` / `DOUBLE PRECISION` — Floating-point representation causes rounding errors in financial calculations. Banned.
- `INTEGER` (store cents) — Common pattern but makes queries and display logic more complex. NUMERIC is more natural.
- `MONEY` type — PostgreSQL-specific, locale-dependent, and poorly supported by ORMs.

### device_uuid Column Type

**Decision**: PostgreSQL native `UUID` type.

**Rationale**: Native UUID type is stored as 16 bytes (vs 36 bytes for TEXT), provides built-in validation, and indexes more efficiently than text UUIDs. SQLAlchemy 2.0+ maps this via `mapped_column(pg.UUID(as_uuid=True))` which converts to/from Python `uuid.UUID` objects.

**Alternatives Considered**:
- `TEXT` / `VARCHAR(36)` — Wastes storage (36 bytes vs 16), no built-in format validation, slower index comparisons.
- `CHAR(36)` — Fixed-width but same drawbacks as TEXT.

### Status Enum

**Decision**: PostgreSQL native `ENUM` type via SQLAlchemy's `Enum` with `create_constraint=False` and a PostgreSQL `CREATE TYPE`.

**Rationale**: Native PostgreSQL ENUM types are stored as 4 bytes (efficient), enforce valid values at the database level, and are self-documenting in the schema. SQLAlchemy 2.0+ supports them via Python `enum.Enum` classes mapped to PostgreSQL enum types. The four valid states (`pending`, `processing`, `completed`, `failed`) are well-defined and unlikely to change frequently.

**Alternatives Considered**:
- `VARCHAR` + `CHECK` constraint — More flexible for adding values but loses type safety and is harder to query (no autocomplete in DB tools).
- `SMALLINT` with application-level mapping — Most storage-efficient but loses self-documentation and requires translation in every query.

### Aliases Storage

**Decision**: `JSONB` column for `entity_glossary.aliases`.

**Rationale**: Aliases are a variable-length list of strings per glossary entry. JSONB provides: compact binary storage, supports GIN indexing for containment queries (if needed later), no schema migration needed when list size changes, and natural mapping to Python lists via SQLAlchemy. At the expected scale, JSONB is simpler than a junction table.

**Alternatives Considered**:
- Separate `glossary_aliases` junction table — More normalized but adds join complexity for a simple string list. Overkill at this scale.
- `ARRAY` type — PostgreSQL arrays work but have weaker indexing support and less flexible querying than JSONB.
- `TEXT` with delimiter — Fragile, no type safety, requires parsing.

---

## 11. Testing Strategy

**Decision**: pytest + pytest-asyncio for async test support. httpx `AsyncClient` for FastAPI integration tests. Real PostgreSQL container for integration tests.

**Rationale**: The spec's clarification session explicitly states the database should not be mocked — integration tests must hit a real database. Using testcontainers or a Docker-based test database ensures tests verify actual PostgreSQL behavior (constraints, indexes, enum types). httpx's `AsyncClient` integrates natively with FastAPI's `TestClient` for async endpoint testing.

**Test Categories**:
- **Unit tests**: Config validation, model schema verification (no DB required)
- **Integration tests**: Health endpoint, migration apply/rollback, constraint enforcement (requires DB)

**Alternatives Considered**:
- SQLite for tests — Different behavior from PostgreSQL (no native UUIDs, no ENUM, different constraint handling). Would mask real issues.
- Mocked database — Explicitly rejected per clarification. Mocked tests can pass while production migrations fail.
- `FastAPI.TestClient` (sync) — Works but doesn't test the actual async code path. `httpx.AsyncClient` tests the real async handlers.

---

## 12. Project Layout: Routers/Services/Repositories

**Decision**: Three-layer architecture under `backend/app/`: `routers/` (request handling) → `services/` (business logic) → `repositories/` (data access). Repositories are defined but mostly empty in Module 2.

**Rationale**: The spec explicitly requires "structured project layout with routers/services/repositories separation" (User Story 5). This layered architecture enables: (a) multiple developers working on different features concurrently (different layers, different files), (b) future modules (auth, API, AI processing) slot into existing layers without restructuring, (c) testing each layer independently.

**Layer Responsibilities**:
- **Routers**: HTTP request/response handling, input validation (Pydantic models), dependency injection, status codes. No business logic, no direct DB access.
- **Services**: Business logic, orchestration, error handling. Receives validated data from routers, calls repositories for data access.
- **Repositories**: Database operations (CRUD), query building, session management. Returns domain models or None.

**Module 2 Scope**: Only the health router/service is implemented. The repository layer has a base structure but no concrete implementations — those come in Module 6 (Backend API).

**Alternatives Considered**:
- Flat structure (all in `main.py`) — Doesn't meet the spec requirement for separation. Becomes unmaintainable after Module 3.
- Domain-driven (feature folders) — More complex, requires cross-cutting concern decisions upfront. Layer-based is simpler for a 4-table schema.
- Repository pattern with abstract base — Over-engineered for Module 2. A simple base class or none at all is sufficient.
