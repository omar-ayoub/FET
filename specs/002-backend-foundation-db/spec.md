# Feature Specification: Backend Foundation & Database

**Feature Branch**: `002-backend-foundation-db`
**Created**: 2026-03-25
**Status**: Draft
**Input**: User description: "Backend Foundation & Database — Create the FastAPI 0.130+ backend with Python 3.12+, PostgreSQL 16, and Docker Compose infrastructure. Must include: structured project layout with routers/services/repositories separation, SQLAlchemy 2.0+ models for 4 tables (employees, expenses, corrections, entity_glossary), Alembic migrations with rollback, psycopg 3 async driver with connection pooling, health endpoint, structured logging, Docker Compose containers, proper indexes, and environment configuration via .env with validation. Module 2 of 11 — backend foundation for Pillars Voice Ops. No auth yet, no business logic — just the infrastructure and schema."

## Clarifications

### Session 2026-03-25

- Q: What are the valid processing status values for expenses? → A: Four-state lifecycle: `pending` (created offline, awaiting sync), `processing` (synced, AI extraction in progress), `completed` (processing done, ready for review), `failed` (processing error, needs retry or manual entry). Default value for new records: `pending`.
- Q: Should the database container be network-isolated from external access? → A: Yes — database on internal-only container network, not exposed to host by default. A development override profile may expose the database port for debugging tools.
- Q: What is the maximum acceptable startup time for the backend service? → A: 30 seconds maximum from container start to accepting requests (including database connection pool initialization).
- Q: What is the expected data volume/scale? → A: Small-to-medium scale — up to 50 active employees, up to 10,000 expenses per month. Index and pool sizing strategies should accommodate this scale with headroom.
- Q: What fields should the health endpoint response contain? → A: Status (healthy/degraded/unhealthy), database connectivity (connected/disconnected), service version, and server timestamp. Sensitive internals (connection pool stats, query latencies) excluded from default response.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Backend Service Startup and Health Verification (Priority: P1)

A developer or operations engineer starts the backend service (and its database dependency) with a single command. Once running, the service exposes a health check endpoint that confirms both the application and database are operational. This is the foundational capability upon which all future modules depend.

**Why this priority**: Without a running, verifiable backend service, no subsequent modules (auth, sync, AI processing) can be built or tested. The health endpoint also serves as the connectivity check required by the PWA's offline-first architecture (Constitution Principle I).

**Independent Test**: Can be fully tested by starting the service containers and sending a request to the health endpoint — delivers confirmation that the entire backend stack is operational.

**Acceptance Scenarios**:

1. **Given** the backend service and database containers are started, **When** a client sends a request to the health endpoint, **Then** the system returns a success status indicating both the application and database are healthy.
2. **Given** the database container is stopped or unreachable, **When** a client sends a request to the health endpoint, **Then** the system returns a degraded or unhealthy status indicating the database is unavailable.
3. **Given** the backend service is starting for the first time, **When** the service initializes, **Then** database connection pooling is established and the service becomes ready to accept requests within 30 seconds.

---

### User Story 2 - Database Schema Provisioning via Migrations (Priority: P1)

A developer provisions the complete database schema by running a migration command. The schema includes all four core data tables (employees, expenses, corrections, entity glossary) with proper relationships and indexing. Migrations can be rolled back to a previous state if needed.

**Why this priority**: The database schema is the data backbone for the entire application. Without it, no data can be stored, queried, or validated. Rollback capability ensures safe iterative development.

**Independent Test**: Can be fully tested by running the migration command against a clean database and verifying that all tables, columns, indexes, and constraints are created correctly. Rollback can be tested by reverting and confirming the schema returns to its prior state.

**Acceptance Scenarios**:

1. **Given** a clean database with no tables, **When** the migration command is run, **Then** all four tables (employees, expenses, corrections, entity_glossary) are created with their defined columns, types, and constraints.
2. **Given** the full schema has been applied, **When** the rollback command is run, **Then** the schema reverts to the previous migration state without data corruption.
3. **Given** the expenses table exists, **When** a record is inserted with a duplicate device identifier, **Then** the database rejects the insert due to the uniqueness constraint.
4. **Given** the schema is applied, **When** the indexes are inspected, **Then** indexes exist on device_uuid, employee_id, status, created_at, and composite indexes for common query patterns (e.g., employee + status, employee + date range).

---

### User Story 3 - Containerized Development Environment (Priority: P2)

A developer clones the repository and starts the entire backend stack (application server + database) using a single container orchestration command. Environment configuration is managed through a local file with validation to prevent misconfiguration.

**Why this priority**: A reproducible, containerized environment eliminates "works on my machine" issues and accelerates onboarding. Environment validation catches configuration errors before they cause runtime failures.

**Independent Test**: Can be fully tested by running the container orchestration command on a fresh machine (with container runtime installed) and verifying all services start and communicate correctly.

**Acceptance Scenarios**:

1. **Given** a developer has cloned the repository and has a container runtime installed, **When** they run the orchestration start command, **Then** both the application and database containers start, connect to each other, and the health endpoint responds successfully.
2. **Given** a required environment variable is missing or invalid, **When** the application starts, **Then** it fails immediately with a clear error message identifying the missing or invalid configuration.
3. **Given** the containers are running, **When** the developer makes a code change, **Then** the application reflects the change without requiring a full container rebuild (development mode).

---

### User Story 4 - Structured Logging for Observability (Priority: P2)

The backend service emits structured log entries for all significant operations (startup, shutdown, requests, errors, database events). Logs are machine-parseable and include contextual metadata such as timestamps, severity levels, and request identifiers.

**Why this priority**: Structured logging is essential for debugging, monitoring, and future observability tooling. Without it, diagnosing production issues becomes guesswork.

**Independent Test**: Can be fully tested by starting the service, triggering various operations (health check, invalid request, startup), and verifying that log entries contain structured fields with appropriate metadata.

**Acceptance Scenarios**:

1. **Given** the backend service is running, **When** a request is received, **Then** a structured log entry is emitted containing timestamp, severity level, request path, and response status.
2. **Given** an error occurs during request processing, **When** the error is logged, **Then** the log entry includes the error type, message, and stack trace in a structured format.
3. **Given** the service starts up, **When** initialization completes, **Then** startup logs indicate the service version, listening address, and database connection status.

---

### User Story 5 - Modular Project Structure for Team Development (Priority: P3)

The backend codebase follows a layered architecture separating request handling, business logic, and data access. This enables multiple developers to work on different features concurrently without conflicts and ensures future modules can be added without restructuring.

**Why this priority**: While not user-visible, a clean architecture prevents technical debt accumulation across the remaining 9 modules. The separation makes it straightforward to add auth (Module 3), API endpoints (Module 6), and AI processing (Module 8) independently.

**Independent Test**: Can be verified by code review confirming that request handling, service logic, and data access layers are in separate, well-defined locations with clear import boundaries.

**Acceptance Scenarios**:

1. **Given** the project structure exists, **When** a developer needs to add a new endpoint, **Then** they can create it in the request handling layer without modifying the data access layer.
2. **Given** the project structure exists, **When** a developer needs to change a database query, **Then** they can modify the data access layer without changing the request handling layer.

---

### Edge Cases

- What happens when the database connection pool is exhausted under high concurrent load?
- How does the system handle database connection drops during an active request?
- What happens when migration is run against a database that already has a partial schema (interrupted migration)?
- How does the system behave when environment variables contain valid types but semantically invalid values (e.g., negative pool size, port out of range)?
- What happens when the database disk is full and a write operation is attempted?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST expose a health check endpoint that verifies both application and database connectivity, returning a structured status response
- **FR-002**: System MUST support forward and backward database migrations for all schema changes, with each migration being atomic and reversible
- **FR-003**: System MUST define four core data tables with the following entities and relationships:
  - **Employees**: identifier, hashed credential, display name, active status
  - **Expenses**: identifier, device-generated unique identifier, employee reference, monetary amount with 2-decimal precision, currency, vendor, category, project, notes, audio file path, image file path, raw transcription, processing status (valid values: pending, processing, completed, failed; default: pending), creation timestamp
  - **Corrections**: identifier, expense reference (via device identifier), field name, AI-generated value, human-corrected value, transcription context, employee reference, creation timestamp
  - **Entity Glossary**: identifier, field name, canonical value, alias list, usage frequency count, last usage timestamp, active status
- **FR-004**: System MUST enforce a uniqueness constraint on the expense device identifier to support idempotent sync (Constitution Principle VI)
- **FR-005**: System MUST maintain database indexes on frequently queried fields: device identifier, employee reference, processing status, creation timestamp, and composite indexes for employee+status and employee+date range queries
- **FR-006**: System MUST use asynchronous database connections with connection pooling to support concurrent request handling
- **FR-007**: System MUST validate all environment configuration at startup and fail with descriptive error messages if required values are missing or invalid
- **FR-008**: System MUST emit structured log entries (not plain text) for all operations including startup, requests, errors, and database events
- **FR-009**: System MUST be deployable as containerized services (application + database) via a single orchestration command
- **FR-010**: System MUST store monetary amounts with fixed-point precision (10 digits, 2 decimal places) to prevent floating-point arithmetic errors
- **FR-011**: System MUST enforce referential integrity between expenses and employees, and between corrections and expenses
- **FR-012**: System MUST support a development mode where application code changes are reflected without full container rebuilds
- **FR-013**: System MUST isolate the database on an internal-only container network, not directly accessible from the host or external networks by default. A development override may expose the database port for debugging tools
- **FR-014**: System MUST return a health response containing: overall status (healthy/degraded/unhealthy), database connectivity (connected/disconnected), service version, and server timestamp. Sensitive internals (pool stats, query latencies) MUST NOT be included in the default response

### Key Entities

- **Employee**: Represents a field worker who captures expenses. Has a hashed credential for future authentication, a display name, and an active/inactive status. One employee can have many expenses and corrections.
- **Expense**: The central data record — a single expense captured by a field worker. Linked to one employee. Contains financial data (amount, currency, vendor, category, project), media references (audio path, image path), AI transcription data, and a processing status with four lifecycle states: pending (created offline) → processing (AI extraction in progress) → completed (ready for review) or failed (needs retry). The device-generated unique identifier enables offline-first creation and idempotent sync.
- **Correction**: A record of a human correction to an AI-extracted field. Links to one expense (via device identifier) and one employee. Tracks what the AI suggested, what the human corrected it to, and the original transcription context. Feeds the self-learning AI loop (Constitution Principle III).
- **Entity Glossary**: A lookup table of canonical entity names (vendors, categories, projects) with aliases and usage frequency. Built from correction data over time. Used for autocomplete and prompt injection in AI extraction.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new developer can start the complete backend stack from a clean repository clone in under 5 minutes (assuming container runtime is pre-installed)
- **SC-002**: The health check endpoint responds within 500 milliseconds when both services are healthy, and within 2 seconds when the database is degraded
- **SC-003**: Database migrations can be applied to a clean database and fully rolled back without errors or data loss
- **SC-004**: All four data tables are created with correct relationships, constraints, and indexes as verified by automated schema tests
- **SC-005**: The system handles at least 50 concurrent connections to the database without connection errors or pool exhaustion
- **SC-006**: All log entries are structured (machine-parseable) and contain timestamp, severity, and contextual metadata
- **SC-007**: The application fails to start within 10 seconds with a clear error message when any required environment variable is missing or invalid
- **SC-008**: The unique constraint on expense device identifier correctly rejects duplicate inserts, supporting the idempotent sync requirement
- **SC-009**: The backend service is ready to accept requests within 30 seconds of container start, including database connection pool initialization

## Assumptions

- Docker and Docker Compose (or equivalent container runtime) are available on the developer's machine
- No authentication or authorization is required for this module — endpoints are open (auth is a separate module)
- No business logic beyond health checking is implemented — this module provides infrastructure and schema only
- The database will run as a containerized service in development; production deployment configuration is deferred to Module 11
- Connection pool sizing defaults (min 5, max 20 connections) are appropriate for development and early production use
- The health endpoint will be publicly accessible (no auth) as it serves as the PWA's connectivity check per Constitution Principle I
- Expected scale: up to 50 active employees, up to 10,000 expenses per month. Index strategies and pool sizing should accommodate this volume with reasonable headroom for growth
