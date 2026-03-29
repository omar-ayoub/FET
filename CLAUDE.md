# Pillars Voice Ops — Claude Code Context

## Project Overview

Pillars Voice Ops is a bilingual (Arabic/English) Progressive Web App for field expense capture via voice input.

- **Module 1**: Frontend PWA shell and i18n scaffold (completed)
- **Module 2**: Backend foundation with PostgreSQL 16 and database schema (completed)
- **Module 3**: PIN authentication full-stack — 4-digit PIN login, JWT sessions, IP rate limiting (completed)
- **Module 7**: Audio normalization service — ffmpeg integration, 16kHz mono WAV conversion, per-user rate limiting (completed)
- **Module 8**: AI transcription & extraction pipeline — gpt-4o-mini-transcribe + gpt-4o-mini, Egyptian Arabic vendor/product disambiguation, per-user token usage tracking (completed)
- **Module 9**: Review/edit/sync frontend — ReviewForm with AI pre-fill, quick-confirm, sticky CTA, camera capture, Dexie.js offline store, expense list with status colors (completed)

## Tech Stack (Constitutional — Do Not Substitute)

### Frontend (Module 1)
- **Frontend**: React 18+ (functional components, hooks only — NO class components), Vite 6.x+, TypeScript strict mode
- **PWA**: vite-plugin-pwa v1.0+ with Workbox generateSW strategy
- **Styling**: Tailwind CSS 4.x via `@tailwindcss/vite` plugin — CSS-first config with `@theme` block, built-in logical properties (ps-*, pe-*, ms-*, me-*) — no RTL plugin, no PostCSS config needed
- **i18n**: react-i18next + i18next with `ar-u-nu-latn` locale for Western numeral enforcement
- **Testing**: Vitest (unit), Playwright (E2E/offline), playwright-lighthouse (PWA audit)

### Backend (Module 2)
- **Backend**: FastAPI 0.130+ (async endpoints, lifespan context manager)
- **Database**: PostgreSQL 16 with psycopg 3 async driver (postgresql+psycopg://)
- **ORM**: SQLAlchemy 2.0+ with DeclarativeBase, Mapped[], mapped_column() — NO legacy Column() syntax
- **Migrations**: Alembic with async support
- **Config**: Pydantic V2 with pydantic-settings (BaseSettings, SettingsConfigDict)
- **Logging**: structlog for structured JSON logs
- **Audio Processing**: ffmpeg via asyncio.create_subprocess_exec with 30s timeout, slowapi for per-user rate limiting (10 req/min)
- **Container**: Docker Compose (python:3.12-slim + ffmpeg via apt-get + postgres:16-alpine)
- **Testing**: pytest + pytest-asyncio + httpx + testcontainers

## Key Rules

<!-- speckit:auto-start — do not edit between markers -->
- All UI text must use `t()` from react-i18next — no hardcoded strings
- Use logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`) — never `pl-*`, `pr-*`, `ml-*`, `mr-*` for directional spacing
- Arabic-Indic numerals (٠-٩) must NEVER appear — use `numberingSystem: 'latn'` everywhere
- All interactive elements must be >= 44x44px tap target
- iOS safe-area insets via `env(safe-area-inset-*)` with `viewport-fit=cover`
- Language preference stored in localStorage key `pillars-lang` (values: `'ar'` or `'en'`)
- Default language is Arabic (RTL)
- Service worker uses `registerType: 'autoUpdate'` — no user prompt for updates
- Self-host all fonts (no CDN) for offline support
- Precache budget: < 2MB total

### Backend Rules (Module 2)
- All models use SQLAlchemy 2.0+ DeclarativeBase with `Mapped[]`/`mapped_column()` — NO legacy `Column()` syntax
- All Pydantic models use V2 syntax (`BaseModel`, `Field`, `ConfigDict`) — NO V1 syntax
- PostgreSQL connection string format: `postgresql+psycopg://` (psycopg 3, NOT asyncpg)
- Layered architecture: routers → services → repositories (strict import boundaries)
- Routers MAY import services and Pydantic schemas
- Services MAY import repositories and domain models
- Repositories MAY import models and database session
- NO reverse imports: a repository must never import a router
<!-- speckit:auto-end -->

## Architecture

### Module 1: Frontend PWA Shell
- **Frontend-only**, no backend, no database
- **Storage**: localStorage only (`pillars-lang` key)
- **Layout**: Three-slot BaseLayout — Header (56px) + Main (scrollable) + BottomNav (64px)
- **Routes**: `/` (Home), `/expenses` (placeholder), `/record` (placeholder), `/settings` (placeholder)

### Module 2: Backend Foundation & Database
- **Web app with backend**: `backend/` at repository root alongside existing `src/` (frontend)
- **Docker Compose** files at repo root
- **Layered architecture**: routers → services → repositories (strict import boundaries)
- **5 tables**: employees, expenses, corrections, entity_glossary, rate_limit_attempts
- **Health endpoint**: GET /health returns structured status (healthy/degraded/unhealthy)
- **Database network isolation**: Internal-only network for PostgreSQL container

### Module 7: Audio Normalization Service
- **Audio normalization endpoint**: POST /api/audio/normalize accepts multipart audio uploads, validates via ffmpeg probe, converts to 16kHz mono WAV
- **Rate limiting**: 10 requests/minute per authenticated user via slowapi (in-memory, no Redis for v1)
- **Health integration**: GET /health includes ffmpeg availability status and version
- **Temporary file handling**: tempfile.mkstemp with guaranteed cleanup in finally block
- **No database persistence**: All audio processing is transient, no new tables added

### Module 8: AI Transcription & Extraction Pipeline
- **Endpoints**: POST /api/ai/transcribe, /api/ai/extract, /api/ai/process (full pipeline)
- **Models**: `gpt-4o-mini-transcribe` for Arabic audio → text, `gpt-4o-mini` for structured expense extraction
- **Vendor/product disambiguation**: Three-layer defence — prompt education, `required_fields` fix (vendor not required), post-processing with Arabic normalization + product-word filter + glossary fuzzy match
- **Personal funds detection**: `paid_with_personal_funds` extracted from phrases like "من جيبي" — propagated through to ReviewForm
- **Token usage tracking**: Every API call writes a row to `ai_usage_log` (employee FK, model, operation, real token counts from `response.usage`, USD cost). `app/ai_pricing.py` is the admin-editable pricing config.
- **Pricing** (last verified 2026-03-28): gpt-4o-mini-transcribe $3.00/1M audio tokens; gpt-4o-mini $0.15/$0.60 per 1M input/output tokens
- **DB table**: `ai_usage_log` (migration 004) — indexed on employee_id + created_at for dashboard aggregation

### Module 9: Review/Edit/Sync Frontend
- **ReviewForm**: AI pre-fills all fields; quick-confirm button when AI confidence is high; sticky bottom CTA bar; category frequency sorting (localStorage); "own money" toggle with onboarding hint
- **ExpensesPage**: Expense card list with sync-status color coding (green/orange/yellow/red/gray); one-time dismissable legend strip; per-card status text labels (toggle in Settings)
- **SettingsPage**: Theme switcher (light/dark/system); "Expenses Display" section with show-labels toggle; Event Log viewer
- **Offline store**: Dexie.js IndexedDB via `useLiveQuery` — expenses persist offline; sync status tracked per record
- **Camera capture**: Photo attachment with client-side JPEG compression
- **i18n**: All new keys in both `en.json` and `ar.json` including status labels, legend, settings

## Design Documents

### Module 1 (Frontend)
- `specs/001-frontend-pwa-shell/spec.md` — Feature specification
- `specs/001-frontend-pwa-shell/plan.md` — Implementation plan
- `specs/001-frontend-pwa-shell/research.md` — Technology decisions
- `specs/001-frontend-pwa-shell/data-model.md` — Data entities
- `specs/001-frontend-pwa-shell/contracts/i18n-namespace.md` — i18n key contract
- `specs/001-frontend-pwa-shell/contracts/layout-slots.md` — Layout slot contract
- `specs/001-frontend-pwa-shell/quickstart.md` — Developer setup guide

### Module 2 (Backend)
- `specs/002-backend-foundation-db/spec.md` — Feature specification
- `specs/002-backend-foundation-db/plan.md` — Implementation plan
- `specs/002-backend-foundation-db/research.md` — Technology decisions
- `specs/002-backend-foundation-db/data-model.md` — Database schema (4 tables)
- `specs/002-backend-foundation-db/contracts/health-endpoint.md` — Health endpoint API contract
- `specs/002-backend-foundation-db/contracts/project-structure.md` — Layered architecture contract
- `specs/002-backend-foundation-db/quickstart.md` — Backend setup guide
- `.specify/memory/constitution.md` — Project constitution (v1.1.0)

### Module 3 (PIN Authentication)
- `specs/003-pin-authentication-full/spec.md` — Feature specification
- `specs/003-pin-authentication-full/plan.md` — Implementation plan
- `specs/003-pin-authentication-full/research.md` — Technology decisions
- `specs/003-pin-authentication-full/data-model.md` — Data entities (rate_limit_attempts table, JWT)
- `specs/003-pin-authentication-full/contracts/auth-endpoints.md` — Auth API contract (POST /auth/login, GET /auth/verify)
- `specs/003-pin-authentication-full/contracts/auth-frontend.md` — Frontend auth contract (AuthContext, routes, i18n keys)
- `specs/003-pin-authentication-full/quickstart.md` — Auth setup guide
- `specs/003-pin-authentication-full/README.md` — Implementation record

### Module 7 (Audio Normalization Service)
- `specs/007-audio-normalization/spec.md` — Feature specification
- `specs/007-audio-normalization/plan.md` — Implementation plan
- `specs/007-audio-normalization/research.md` — Technology decisions
- `specs/007-audio-normalization/data-model.md` — Data flow and Pydantic schemas
- `specs/007-audio-normalization/contracts/audio-normalize-endpoint.md` — API contract (POST /api/audio/normalize, GET /health with ffmpeg)
- `specs/007-audio-normalization/quickstart.md` — Audio normalization setup guide
- `specs/007-audio-normalization/tasks.md` — Task breakdown

### Module 8 (AI Pipeline & Token Tracking)
- `backend/app/ai_pricing.py` — Pricing config (admin-managed); update when OpenAI changes rates
- `backend/app/models/ai_usage.py` — `ai_usage_log` SQLAlchemy model
- `backend/alembic/versions/004_add_ai_usage_log.py` — DB migration
- `backend/app/repositories/usage_repo.py` — log_usage(), get_usage_summary() for admin dashboard
- `backend/app/services/ai_service.py` — Full pipeline: normalize → transcribe → extract with vendor cleaning
- `backend/tests/unit/test_ai_usage.py` — 15 unit tests for pricing, repo, and service token capture

### Module 9 (Review/Edit/Sync Frontend)
- `src/pages/ReviewPage.tsx` — Route wrapper loading expense from Dexie
- `src/components/ReviewForm.tsx` — Full review/edit form with AI pre-fill and quick-confirm
- `src/pages/ExpensesPage.tsx` — Expense list with status colors, legend, per-card labels
- `src/pages/SettingsPage.tsx` — Theme + display preferences + event log
- `src/db/database.ts` — Dexie.js schema and instance
- `src/db/types.ts` — LocalExpense, AIExtractionSnapshot TypeScript types

## Backend Commands (Module 2)

### Docker Compose
```bash
docker compose up -d          # Start services
docker compose down             # Stop containers (keep data)
docker compose down -v           # Stop containers and delete database volume
docker compose logs -f api       # Follow API logs
docker compose exec api pytest   # Run tests in container
```

### Alembic Migrations
```bash
docker compose exec api alembic upgrade head     # Apply migrations
docker compose exec api alembic downgrade -1      # Rollback one migration
docker compose exec api alembic revision --autogenerate -m "description"  # Create new migration
docker compose exec api alembic history              # View migration history
```

### Testing
```bash
docker compose exec api pytest              # All tests
docker compose exec api pytest tests/unit/    # Unit tests only
docker compose exec api pytest tests/integration/  # Integration tests (requires DB)
pytest -v                               # Verbose output
```

### Local Development (Without Docker)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
source .venv/bin/activate       # Linux/macOS
pip install -r requirements.txt
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Environment Variables (Module 2)

| Variable | Required | Default | Description |
|----------|-----------|----------|-------------|
| `PILLARS_DATABASE_URL` | YES | — | PostgreSQL connection string (`postgresql+psycopg://user:pass@host:port/db`) |
| `PILLARS_SECRET_KEY` | YES | — | Application secret key (used in future modules for JWT) |
| `PILLARS_DB_POOL_SIZE` | NO | `5` | Minimum database connection pool size |
| `PILLARS_DB_MAX_OVERFLOW` | NO | `15` | Maximum additional connections above pool size |
| `PILLARS_LOG_LEVEL` | NO | `INFO` | Logging level (DEBUG, INFO, WARNING, ERROR) |
| `PILLARS_APP_VERSION` | NO | `0.1.0` | Application version (shown in health endpoint) |
| `PILLARS_ENVIRONMENT` | NO | `development` | Environment name (development, staging, production) |

### PostgreSQL Container Variables
| Variable | Required | Default | Description |
|----------|-----------|----------|-------------|
| `POSTGRES_DB` | YES | `pillars_dev` | Database name |
| `POSTGRES_USER` | YES | `pillars` | Database username |
| `POSTGRES_PASSWORD` | YES | `dev_password` | Database password |
