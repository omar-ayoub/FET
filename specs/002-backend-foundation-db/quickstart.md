# Quickstart: Backend Foundation & Database

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25

---

## Prerequisites

- **Docker** and **Docker Compose** v2+ installed and running
- **Git** (to clone the repository)
- **Python 3.12+** (optional — for local development without Docker)

---

## 1. Quick Start (Docker — Recommended)

### Clone and configure

```bash
git clone <repo-url> && cd FET
git checkout 002-backend-foundation-db
cp .env.example .env
```

### Start everything

```bash
docker compose up -d
```

This starts:
- **api** — FastAPI backend on `http://localhost:8000`
- **db** — PostgreSQL 16 on internal network (not exposed by default)

### Verify

```bash
curl http://localhost:8000/health
```

Expected response:
```json
{
  "status": "healthy",
  "database": "connected",
  "version": "0.1.0",
  "timestamp": "2026-03-25T10:30:00.000Z"
}
```

### Run migrations

Migrations run automatically on container startup. To run manually:

```bash
docker compose exec api alembic upgrade head
```

### Stop

```bash
docker compose down          # Stop containers (keep data)
docker compose down -v       # Stop containers and delete database volume
```

---

## 2. Connect to the Database

PostgreSQL is exposed on `localhost:5432` for external tools (DBeaver, pgAdmin, psql):

```
Host: localhost
Port: 5432
Database: pillars_dev
Username: pillars
Password: dev_password  (see .env file)
```

---

## 3. Local Development (Without Docker)

For developers who prefer running Python directly:

### Set up Python environment

```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # Linux/macOS
# .venv\Scripts\activate       # Windows

pip install -r requirements.txt
pip install -r requirements-dev.txt
```

### Start PostgreSQL

You need a PostgreSQL 16 instance. Options:
- Docker: `docker run -d --name pillars-db -e POSTGRES_DB=pillars_dev -e POSTGRES_USER=pillars -e POSTGRES_PASSWORD=dev_password -p 5432:5432 postgres:16-alpine`
- System install: Create the database and user manually

### Configure environment

```bash
cp .env.example .env
# Edit .env with your database connection details
```

### Run migrations

```bash
cd backend
alembic upgrade head
```

### Start the server

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

---

## 4. Running Tests

### With Docker (Recommended)

Integration tests require a separate `pillars_test` database. Create it once:

```bash
docker compose exec db createdb -U pillars pillars_test
```

Then run tests:

```bash
docker compose exec api pytest              # All tests (60 tests)
docker compose exec api pytest tests/unit/  # Unit tests only
docker compose exec api pytest tests/integration/  # Integration tests
docker compose exec api pytest -v           # Verbose output
```

The `TEST_DATABASE_URL` is automatically set to `postgresql+psycopg://pillars:dev_password@db:5432/pillars_test` in `docker-compose.yml`.

### Locally (Without Docker)

```bash
cd backend
export TEST_DATABASE_URL=postgresql+psycopg://pillars:dev_password@localhost:5432/pillars_test
pytest                          # All tests
pytest tests/unit/              # Unit tests only
pytest tests/integration/       # Integration tests (requires running DB)
pytest -v                       # Verbose output
```

> **Important**: Always point `TEST_DATABASE_URL` at a dedicated test database. The migration tests run `alembic downgrade base` which drops all tables.

---

## 5. Common Tasks

### Create a new migration

```bash
# After modifying SQLAlchemy models:
docker compose exec api alembic revision --autogenerate -m "description of change"
```

### Rollback last migration

```bash
docker compose exec api alembic downgrade -1
```

### View migration history

```bash
docker compose exec api alembic history
docker compose exec api alembic current
```

### View logs

```bash
docker compose logs -f api     # Follow API logs
docker compose logs -f db      # Follow DB logs
```

### Rebuild containers

```bash
docker compose build --no-cache api
docker compose up -d
```

---

## 6. Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PILLARS_DATABASE_URL` | YES | — | PostgreSQL connection string (`postgresql+psycopg://user:pass@host:port/db`) |
| `PILLARS_SECRET_KEY` | YES | — | Application secret key (used in future modules for JWT) |
| `PILLARS_DB_POOL_SIZE` | NO | `5` | Minimum database connection pool size |
| `PILLARS_DB_MAX_OVERFLOW` | NO | `15` | Maximum additional connections above pool size |
| `PILLARS_LOG_LEVEL` | NO | `INFO` | Logging level (DEBUG, INFO, WARNING, ERROR) |
| `PILLARS_APP_VERSION` | NO | `0.1.0` | Application version (shown in health endpoint) |
| `PILLARS_ENVIRONMENT` | NO | `development` | Environment name (development, staging, production) |

### .env.example

```env
# Required
PILLARS_DATABASE_URL=postgresql+psycopg://pillars:dev_password@db:5432/pillars_dev
PILLARS_SECRET_KEY=change-me-in-production

# Optional
PILLARS_DB_POOL_SIZE=5
PILLARS_DB_MAX_OVERFLOW=15
PILLARS_LOG_LEVEL=INFO
PILLARS_APP_VERSION=0.1.0
PILLARS_ENVIRONMENT=development

# PostgreSQL container (used by docker-compose)
POSTGRES_DB=pillars_dev
POSTGRES_USER=pillars
POSTGRES_PASSWORD=dev_password
```

---

## 7. Project Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, lifespan, middleware
│   ├── config.py            # Pydantic V2 Settings (env validation)
│   ├── database.py          # Async engine, session factory
│   ├── logging_config.py    # structlog configuration
│   ├── models/              # SQLAlchemy 2.0+ models
│   ├── routers/             # FastAPI route handlers
│   ├── services/            # Business logic layer
│   └── repositories/        # Data access layer
├── alembic/                 # Database migrations
├── tests/                   # pytest test suite
├── Dockerfile
├── requirements.txt
└── requirements-dev.txt
```

See [contracts/project-structure.md](contracts/project-structure.md) for layer conventions.
