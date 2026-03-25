# Contract: Backend Project Structure

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25
**Status**: Active
**Consumers**: All future backend modules (Modules 3, 6–11)

---

## Overview

The backend follows a three-layer architecture: **Routers** → **Services** → **Repositories**. Each layer has a single responsibility and clear import boundaries.

---

## Layer Definitions

### Routers (`app/routers/`)

**Responsibility**: HTTP request/response handling only.

| Allowed | Not Allowed |
|---------|-------------|
| FastAPI route decorators | Direct database access |
| Pydantic request/response models | Business logic |
| Dependency injection (`Depends`) | SQLAlchemy imports |
| HTTP status codes | Raw SQL queries |
| Input validation via Pydantic | File system operations |

**Naming Convention**: `{resource}.py` (e.g., `health.py`, `expenses.py`, `auth.py`)
**Router Prefix**: `/{resource}` (e.g., `/health`, `/expenses`, `/auth`)

### Services (`app/services/`)

**Responsibility**: Business logic and orchestration.

| Allowed | Not Allowed |
|---------|-------------|
| Call repositories for data access | Direct database session usage |
| Apply business rules | HTTP-specific logic (status codes, headers) |
| Orchestrate multi-step operations | FastAPI imports |
| Raise domain exceptions | Pydantic request models |
| Call external services (future) | Raw SQL queries |

**Naming Convention**: `{domain}.py` (e.g., `health.py`, `expense_service.py`, `auth_service.py`)

### Repositories (`app/repositories/`)

**Responsibility**: Data access and query building.

| Allowed | Not Allowed |
|---------|-------------|
| SQLAlchemy session operations | Business logic |
| Query building and execution | HTTP-specific logic |
| Transaction management | External service calls |
| Return domain models or None | Raise HTTP exceptions |

**Naming Convention**: `{entity}_repository.py` (e.g., `expense_repository.py`, `employee_repository.py`)

---

## Import Direction

```
Routers → Services → Repositories → Models
   ↓          ↓            ↓
 Schemas    Schemas      Database
(Pydantic) (Pydantic)  (SQLAlchemy)
```

- Routers MAY import Services and Pydantic schemas
- Services MAY import Repositories and domain models
- Repositories MAY import Models and database session
- **No reverse imports** — a repository must never import a router

---

## Shared Components

| Component | Location | Purpose |
|-----------|----------|---------|
| SQLAlchemy models | `app/models/` | Database table definitions |
| Pydantic schemas | `app/schemas/` (future) | Request/response validation models |
| Configuration | `app/config.py` | Environment settings |
| Database session | `app/database.py` | Engine, session factory, `get_db` dependency |
| Logging config | `app/logging_config.py` | structlog setup |
| Application factory | `app/main.py` | FastAPI app creation, lifespan, middleware |

---

## Adding a New Feature (Future Modules)

When adding a new feature (e.g., expenses API in Module 6):

1. **Model**: Add/update `app/models/{entity}.py`
2. **Repository**: Create `app/repositories/{entity}_repository.py`
3. **Service**: Create `app/services/{entity}_service.py`
4. **Router**: Create `app/routers/{entity}.py`
5. **Register**: Include router in `app/main.py`
6. **Migration**: Generate Alembic migration for model changes
7. **Tests**: Add unit tests (service logic) + integration tests (endpoint + DB)

---

## Module 2 Scope

In Module 2, only the following are implemented:
- `app/routers/health.py` — Health check endpoint
- `app/services/health.py` — Health check logic
- `app/repositories/__init__.py` — Empty (no data operations yet)
- `app/models/*` — All 4 table models (schema only, no CRUD)

The full routers/services/repositories pattern is demonstrated by the health feature. Future modules follow the same pattern.
