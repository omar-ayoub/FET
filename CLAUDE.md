# Pillars Voice Ops — Developer Context

## Project Overview

Bilingual (Arabic/English) offline-first PWA for field expense capture via voice input. Event coordinators in Egypt record expenses by voice, AI extracts structured data, users review/correct, and data syncs to PostgreSQL. Corrections feed back into AI prompts for progressive improvement.

### Modules (all completed)

| # | Module | What it does |
|---|--------|-------------|
| 1 | Frontend PWA Shell | React 18 + Vite + Tailwind CSS 4 + i18n + service worker |
| 2 | Backend Foundation | FastAPI + PostgreSQL 16 + SQLAlchemy 2.0 + Alembic + Docker |
| 3 | PIN Authentication | 4-digit PIN login, bcrypt, JWT sessions, IP rate limiting |
| 4 | Dexie Offline Store | IndexedDB via Dexie.js — expenses, corrections, glossary |
| 5 | Voice Recorder | Hold-to-record, cross-browser MIME detection, audio levels |
| 6 | Camera Capture | Receipt photo with JPEG compression, HEIC conversion |
| 7 | Audio Normalization | ffmpeg 16kHz mono WAV conversion, per-user rate limiting |
| 8 | AI Pipeline | gpt-4o-mini-transcribe + gpt-4o-mini, vendor disambiguation, token tracking |
| 9 | Review/Edit/Sync | ReviewForm with AI pre-fill, sticky back header, expense list, sync service |
| 10 | Admin Dashboard | Full admin panel — employees, config, usage, glossary, security, system |

## Tech Stack (Constitutional — Do Not Substitute)

### Frontend
- **Framework**: React 18+ (functional components, hooks only), Vite 6.x+, TypeScript strict
- **PWA**: vite-plugin-pwa v1.0+ with Workbox generateSW, `registerType: 'autoUpdate'`
- **Styling**: Tailwind CSS 4.x via `@tailwindcss/vite` — CSS-first config with `@theme`, logical properties (ps-*, pe-*, ms-*, me-*)
- **i18n**: react-i18next with `ar-u-nu-latn` locale for Western numeral enforcement
- **Offline**: Dexie.js v4 for IndexedDB, `useLiveQuery` for reactive queries
- **Admin**: Lazy-loaded module at `/admin/*` with separate auth context

### Backend
- **API**: FastAPI 0.130+ (async endpoints, lifespan context manager)
- **Database**: PostgreSQL 16, psycopg 3 async (`postgresql+psycopg://`)
- **ORM**: SQLAlchemy 2.0+ — `DeclarativeBase`, `Mapped[]`, `mapped_column()` (NO legacy `Column()`)
- **Migrations**: Alembic async (5 migrations: initial schema → ai_usage_log → admin+app_config)
- **Config**: Pydantic V2 + pydantic-settings (`BaseSettings`, `SettingsConfigDict`)
- **AI**: OpenAI SDK — gpt-4o-mini-transcribe + gpt-4o-mini
- **Audio**: ffmpeg via `asyncio.create_subprocess_exec`, slowapi rate limiting
- **Logging**: structlog for structured JSON logs
- **Container**: Docker Compose (python:3.12-slim + ffmpeg + postgres:16-alpine)

## Key Rules

### Frontend Rules
- All UI text via `t()` from react-i18next — no hardcoded strings
- Logical properties only (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`) — never `pl-*`, `pr-*`
- Arabic-Indic numerals (٠-٩) must NEVER appear — `numberingSystem: 'latn'` everywhere
- Interactive elements >= 44x44px tap target
- iOS safe-area insets via `env(safe-area-inset-*)` with `viewport-fit=cover`
- Language in localStorage `pillars-lang` (`'ar'` or `'en'`), default Arabic (RTL)
- Self-host all fonts (no CDN) for offline support

### Backend Rules
- SQLAlchemy 2.0+ only — `Mapped[]`/`mapped_column()`, NO legacy `Column()`
- Pydantic V2 only — `BaseModel`, `Field`, `ConfigDict`, NO V1
- Layered architecture: routers → services → repositories (strict import direction)
- Routers MAY import services + schemas; Services MAY import repos + models; Repos MAY import models + session
- NO reverse imports (repo must never import router)

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── cli/                  # CLI tools (seed_config, create_admin)
│   │   ├── dependencies/         # FastAPI dependencies (auth)
│   │   ├── models/               # SQLAlchemy models (8 tables)
│   │   ├── repositories/         # Data access layer
│   │   ├── routers/
│   │   │   ├── admin/            # Admin API (auth, employees, config, etc.)
│   │   │   ├── ai.py, audio.py   # AI pipeline + audio normalization
│   │   │   ├── auth.py           # PIN authentication
│   │   │   ├── config_public.py  # Public client config endpoint
│   │   │   └── expenses.py, corrections.py, glossary.py, health.py
│   │   ├── schemas/              # Pydantic request/response models
│   │   ├── services/             # Business logic layer
│   │   ├── ai_pricing.py         # OpenAI pricing config
│   │   ├── config.py             # App settings (Pydantic BaseSettings)
│   │   ├── database.py           # SQLAlchemy engine + session
│   │   ├── main.py               # FastAPI app factory
│   │   └── prompts.py            # AI prompt templates
│   ├── alembic/                  # Database migrations (001-005)
│   └── tests/
├── src/
│   ├── admin/                    # Admin dashboard (lazy-loaded)
│   │   ├── components/           # AdminTable, AdminCard, AdminBadge, etc.
│   │   ├── contexts/             # AdminAuthContext
│   │   ├── i18n/                 # admin-en.json, admin-ar.json
│   │   ├── pages/                # 12 admin pages
│   │   ├── services/             # adminApiClient
│   │   ├── AdminApp.tsx          # Admin router
│   │   ├── AdminLayout.tsx       # Sidebar + topbar layout
│   │   └── AdminSidebar.tsx      # Navigation sidebar
│   ├── components/               # Shared UI components
│   ├── contexts/                 # AuthContext, ThemeContext, ClientConfigContext
│   ├── db/                       # Dexie.js database, types, purge
│   ├── hooks/                    # useVoiceRecorder, useSyncService, etc.
│   ├── i18n/                     # Translations (ar.json, en.json)
│   ├── pages/                    # Main app pages
│   └── services/                 # API client, sync service, logger
├── docker-compose.yml
├── vite.config.ts
└── .env                          # Environment variables
```

## Database Schema (8 tables)

| Table | Migration | Purpose |
|-------|-----------|---------|
| `employees` | 001 | User accounts (PIN hash, name, admin flag, admin password) |
| `expenses` | 001 | Expense records (amount, vendor, category, audio/image paths) |
| `corrections` | 001 | AI→human correction log for prompt improvement |
| `entity_glossary` | 001 | Canonical vendor/product names with aliases |
| `rate_limit_attempts` | 001 | IP-based login rate limiting |
| `ai_usage_log` | 004 | Per-user AI token usage and cost tracking |
| `app_config` | 005 | Runtime configuration (key-value with categories) |
| `admin_audit_log` | 005 | Admin action audit trail |

## API Endpoints

### Public
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | System health (DB, ffmpeg) |
| GET | `/api/config/client` | Frontend feature flags and settings |

### Auth (no token required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | PIN login → JWT |
| GET | `/auth/verify` | Validate JWT |

### Protected (JWT required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/audio/normalize` | Convert audio to 16kHz WAV |
| POST | `/api/ai/transcribe` | Arabic audio → text |
| POST | `/api/ai/extract` | Text → structured expense JSON |
| POST | `/api/ai/process` | Full pipeline (normalize+transcribe+extract) |
| POST | `/api/expenses` | Upload expense |
| PUT | `/api/expenses/{uuid}` | Update expense |
| POST | `/api/corrections/batch` | Sync corrections |
| POST | `/api/glossary/sync` | Sync glossary |

### Admin (admin JWT required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/auth/login` | Admin login (PIN + password) |
| GET | `/admin/employees` | List employees |
| POST | `/admin/employees` | Create employee (duplicate PIN → 409) |
| PATCH | `/admin/employees/{id}` | Update employee |
| GET/PUT | `/admin/config` | View/update runtime config |
| GET | `/admin/usage/*` | AI usage stats |
| GET | `/admin/expenses` | Browse expenses |
| CRUD | `/admin/glossary` | Manage glossary entries |
| GET | `/admin/corrections` | View correction patterns |
| GET/DELETE | `/admin/security/*` | Rate limits + audit log |
| GET | `/admin/system/*` | Health + system stats |

## Commands

### Docker
```bash
docker compose up -d                    # Start all services
docker compose down                     # Stop (keep data)
docker compose down -v                  # Stop + delete DB volume
docker compose up -d --build api        # Rebuild API after code changes
docker compose logs -f api              # Follow API logs
```

### Database
```bash
docker compose exec api alembic upgrade head              # Apply migrations
docker compose exec api alembic downgrade -1              # Rollback one
docker compose exec api alembic history                   # View history
docker compose exec api python -m app.cli.seed_config     # Seed default config
docker compose exec api python -m app.cli.create_admin --name "Name" --pin 1234 --password "pass123"
```

### Frontend
```bash
npm run dev          # Vite dev server (port 5173)
npm run build        # Production build
npx tsc --noEmit     # Type check
```

### Testing
```bash
docker compose exec api pytest              # All backend tests
docker compose exec api pytest tests/unit/  # Unit tests only
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PILLARS_DATABASE_URL` | YES | — | `postgresql+psycopg://user:pass@host:port/db` |
| `PILLARS_SECRET_KEY` | YES | — | JWT signing key |
| `PILLARS_OPENAI_API_KEY` | YES | — | OpenAI API key |
| `PILLARS_DB_POOL_SIZE` | NO | `5` | DB connection pool size |
| `PILLARS_DB_MAX_OVERFLOW` | NO | `15` | Max additional connections |
| `PILLARS_LOG_LEVEL` | NO | `INFO` | Logging level |
| `PILLARS_APP_VERSION` | NO | `0.1.0` | Version in health endpoint |
| `PILLARS_ENVIRONMENT` | NO | `development` | Environment name |
| `POSTGRES_DB` | YES | `pillars_dev` | Database name |
| `POSTGRES_USER` | YES | `pillars` | Database user |
| `POSTGRES_PASSWORD` | YES | `dev_password` | Database password |

## Runtime Configuration (Admin-Managed)

The `app_config` table stores runtime settings. Frontend fetches via `GET /api/config/client`:

| Key | Default | Controls |
|-----|---------|----------|
| `ai.allowed_categories` | 8 categories | Category list in ReviewForm |
| `feature.camera_capture_enabled` | `true` | Show/hide camera on RecordPage |
| `feature.own_money_toggle_enabled` | `true` | Show/hide "own money" in ReviewForm |
| `feature.status_labels_default` | `false` | Default for status label display |
| `frontend.max_recording_duration_seconds` | `120` | Max voice recording length |
| `frontend.sync_max_retries` | `10` | Retries before permanently_failed |
| `frontend.auto_purge_days` | `30` | Days before synced expenses purge |
| `ai.transcription_hint` | Arabic prompt | Whisper transcription hint |
| `ai.extraction_system_prompt` | Full prompt | GPT extraction system prompt |

## Page Navigation

### Routes
| Path | Page | Description |
|------|------|-------------|
| `/` | HomePage | Dashboard with today's total, recent expenses, record button |
| `/expenses` | ExpensesPage | Full expense list with status colors |
| `/record` | RecordPage | Voice/camera capture → AI transcription |
| `/review?expense=<uuid>` | ReviewPage | Review AI draft or edit existing expense |
| `/settings` | SettingsPage | Theme, status labels, logout |
| `/login` | LoginPage | PIN entry |
| `/admin/*` | AdminApp | Lazy-loaded admin dashboard |

### Navigation Flow
- **ReviewPage** has a sticky top header with a back arrow → navigates to `/expenses`
- **ReviewPage confirm** — new drafts (status `draft`) navigate to `/record`; edits (status `pending_sync`/`synced`/`error`) navigate to `/expenses`
- **ReviewPage cancel** — uses `navigate(-1)` (browser back)
- **ExpensesPage** cards → tap navigates to `/review?expense=<uuid>`
- **HomePage** recent expenses → tap navigates to `/review?expense=<uuid>`
- **HomePage** "Record" button → `/record`; "View All" → `/expenses`

## Design Principles

- **WhatsApp simplicity** — zero learning curve, content-first, obvious actions
- **One-thumb operable** — 48x48px touch targets, primary actions at thumb reach
- **Sunlight readable** — 7:1 contrast, bold states, dark mode for indoors
- **Speed over polish** — minimize taps, pre-fill aggressively with AI
- **Bilingual native** — Arabic RTL is default, logical properties everywhere
- **Offline-first** — all data saved to IndexedDB before any network request
