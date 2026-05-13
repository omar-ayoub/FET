# Pillars Voice Ops — Developer Context

## Project Overview

Bilingual (Arabic/English) offline-first PWA for field expense capture via voice input. Event coordinators in Egypt record expenses by voice, AI extracts structured data, users review/correct, and data syncs to PostgreSQL. Corrections feed back into AI prompts for progressive improvement.

### Modules (all completed)

| # | Module | What it does |
|---|--------|-------------|
| 1 | Frontend PWA Shell | React 18 + Vite + Tailwind CSS 4 + i18n + service worker |
| 2 | Backend Foundation | FastAPI + PostgreSQL 16 + SQLAlchemy 2.0 + Alembic + Docker |
| 3 | Email + Password Auth | Email/password login, bcrypt, JWT sessions, account lockout, IP rate limiting |
| 4 | Dexie Offline Store | IndexedDB via Dexie.js — expenses, corrections, glossary |
| 5 | Voice Recorder | Hold-to-record, cross-browser MIME detection, audio levels |
| 6 | Camera Capture | Receipt photo with JPEG compression, HEIC conversion |
| 7 | Audio Normalization | ffmpeg 16kHz mono WAV conversion, per-user rate limiting |
| 8 | AI Pipeline | gpt-4o-mini-transcribe + gpt-4o-mini, vendor disambiguation, token tracking |
| 9 | Review/Edit/Sync | ReviewForm with AI pre-fill, sticky back header, expense list, sync service |
| 10 | Admin Dashboard | Full admin panel — employees, config, usage, glossary, security, system |
| 11 | App Onboarding | 3-slide first-run overlay; biometric enrollment prompt; WebAuthn backend API |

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
- **Migrations**: Alembic async (7 migrations: initial schema → ai_usage_log → admin+app_config → email/password auth → integration API keys)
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

### Cairo Dusk Tokens (Phase 1)
- **CSS Architecture**: `src/styles/` layered structure — `tokens.css` (@theme), `base.css` (resets + fonts), `utilities.css` (helpers), `components/` (per-component CSS)
- **Surface palette**: `surface`, `surface-dim`, `surface-bright`, `surface-container-{lowest,low,,high,highest}`, `on-surface`, `on-surface-variant`, `outline`, `outline-variant`, `inverse-surface`, `inverse-on-surface`
- **Role palettes**: `primary`, `on-primary`, `primary-container`, `on-primary-container`, `secondary`, `on-secondary`, `secondary-container`, `on-secondary-container`, `tertiary`, `on-tertiary`, `tertiary-container`, `on-tertiary-container`, `error`, `on-error`, `error-container`, `on-error-container` + `*-fixed` variants
- **Brand accents**: `ember` (#EC5A2E), `obsidian` (#161B26), `linen` (#FBF8F2), `pistachio` (#89D7A8)
- **Category palette**: `cat-food`, `cat-transport`, `cat-supplies`, `cat-venue`, `cat-equipment`, `cat-printing`, `cat-staff`, `cat-other`
- **Typography**: `font-display`, `font-body` (IBM Plex Sans). Type scale: `text-display`, `text-headline-lg`, `text-headline-lg-mobile`, `text-headline-md`, `text-body-lg`, `text-body-md`, `text-label-lg`, `text-label-md`, `text-code`
- **Radii**: `rounded-sm`, `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full`
- **Primitives**: `src/components/ui/` — Button, Card, Field, Chip, Badge, SectionHeader, AppHeader, BottomNav (barrel export in `index.ts`)
- **Lint guards**: `npm run lint:rtl` (no physical-dir utilities), `npm run lint:hex` (no raw hex outside tokens.css)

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
│   │   ├── models/               # SQLAlchemy models (11 tables)
│   │   ├── repositories/         # Data access layer
│   │   ├── routers/
│   │   │   ├── admin/            # Admin API (auth, employees, config, integration keys, etc.)
│   │   │   ├── ai.py, audio.py   # AI pipeline + audio normalization
│   │   │   ├── auth.py           # Email + password authentication
│   │   │   ├── integration.py    # Third-party integration API (v1)
│   │   │   ├── webauthn.py       # WebAuthn biometric endpoints
│   │   │   ├── config_public.py  # Public client config endpoint
│   │   │   └── expenses.py, corrections.py, glossary.py, health.py
│   │   ├── schemas/              # Pydantic request/response models
│   │   ├── services/             # Business logic layer
│   │   ├── utils/                # Utilities (signed URLs)
│   │   ├── ai_pricing.py         # OpenAI pricing config
│   │   ├── config.py             # App settings (Pydantic BaseSettings)
│   │   ├── database.py           # SQLAlchemy engine + session
│   │   ├── main.py               # FastAPI app factory + SPA static serving
│   │   └── prompts.py            # AI prompt templates
│   ├── alembic/                  # Database migrations (001-007)
│   └── tests/
├── src/
│   ├── admin/                    # Admin dashboard (lazy-loaded)
│   │   ├── components/           # AdminTable, AdminCard, AdminBadge, etc.
│   │   ├── contexts/             # AdminAuthContext
│   │   ├── i18n/                 # admin-en.json, admin-ar.json
│   │   ├── pages/                # 13 admin pages
│   │   ├── services/             # adminApiClient
│   │   ├── AdminApp.tsx          # Admin router
│   │   ├── AdminLayout.tsx       # Sidebar + topbar layout
│   │   └── AdminSidebar.tsx      # Navigation sidebar
│   ├── components/               # Shared UI components
│   │   ├── OnboardingOverlay.tsx # First-run 3-slide walkthrough
│   │   └── BiometricEnrollPrompt.tsx  # Post-login biometric enrollment
│   ├── contexts/                 # AuthContext, ThemeContext, ClientConfigContext
│   ├── db/                       # Dexie.js database, types, purge
│   ├── hooks/                    # useVoiceRecorder, useSyncService, etc.
│   ├── i18n/                     # Translations (ar.json, en.json)
│   ├── pages/                    # Main app pages
│   │   ├── LoginPage.tsx         # Email + password login
│   │   ├── ForgotPasswordPage.tsx
│   │   ├── SetupPasswordPage.tsx
│   │   └── ResetPasswordPage.tsx
│   └── services/                 # API client, sync service, logger
├── dist/                         # Built frontend (bind-mounted → /app/static in API)
├── docker-compose.yml
├── vite.config.ts
└── .env                          # Environment variables
```

## Database Schema (11 tables)

| Table | Migration | Purpose |
|-------|-----------|---------|
| `employees` | 001+006 | User accounts (email, password_hash, account_status, PIN hash legacy) |
| `expenses` | 001+009 | Expense records (amount, vendor, category, audio/image paths — audio optional; geolocation lat/lng/accuracy/captured_at) |
| `corrections` | 001 | AI→human correction log for prompt improvement |
| `entity_glossary` | 001 | Canonical vendor/product names with aliases |
| `rate_limit_attempts` | 001 | IP-based login rate limiting |
| `ai_usage_log` | 004 | Per-user AI token usage and cost tracking |
| `app_config` | 005 | Runtime configuration (key-value with categories) |
| `admin_audit_log` | 005 | Admin action audit trail |
| `auth_tokens` | 006 | One-time tokens for password setup/reset |
| `webauthn_credentials` | 006 | WebAuthn biometric credentials per user |
| `integration_api_keys` | 007 | Third-party integration API key credentials (hashed) |

## API Endpoints

### Public
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | System health (DB, ffmpeg) |
| GET | `/api/config/client` | Frontend feature flags and settings |

### Auth (no token required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | Email + password → JWT |
| POST | `/auth/forgot-password` | Request password reset email (always 200) |
| POST | `/auth/setup-password` | Set initial password via setup token |
| POST | `/auth/reset-password` | Reset password via reset token |
| GET | `/auth/verify` | Validate JWT |

### Protected (JWT required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/audio/normalize` | Convert audio to 16kHz WAV |
| POST | `/api/ai/transcribe` | Arabic audio → text |
| POST | `/api/ai/extract` | Text → structured expense JSON |
| POST | `/api/ai/process` | Full pipeline (normalize+transcribe+extract) |
| POST | `/api/expenses` | Upload expense (audio + image both optional) |
| PUT | `/api/expenses/{uuid}` | Update expense |
| POST | `/api/corrections/batch` | Sync corrections |
| POST | `/api/glossary/sync` | Sync glossary |
| POST | `/auth/webauthn/register/begin` | Start WebAuthn registration |
| POST | `/auth/webauthn/register/complete` | Complete WebAuthn registration |
| DELETE | `/auth/webauthn/credentials/{id}` | Delete WebAuthn credential |

### Integration API (integration API key required)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/integration/v1/expenses` | List completed expenses (paginated, since filter) |
| GET | `/api/integration/v1/expenses/{uuid}` | Get single completed expense by UUID |
| GET | `/api/integration/v1/files/{token}` | Serve audio/image via HMAC signed token (public) |

### WebAuthn (public — no token required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/webauthn/authenticate/begin` | Start WebAuthn authentication |
| POST | `/auth/webauthn/authenticate/complete` | Complete WebAuthn authentication |

### Admin (admin JWT required)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/auth/login` | Admin login (email + password) |
| GET | `/admin/employees` | List employees |
| POST | `/admin/employees` | Create employee |
| PATCH | `/admin/employees/{id}` | Update employee |
| GET/PUT | `/admin/config` | View/update runtime config |
| GET | `/admin/usage/*` | AI usage stats |
| GET | `/admin/expenses` | Browse expenses |
| PATCH | `/admin/expenses/{id}/status` | Change expense status (e.g. pending → completed) |
| GET | `/admin/expenses/{id}` | Get expense detail with corrections |
| GET | `/admin/expenses/{id}/media/{type}` | Stream audio or image file (admin only) |
| DELETE | `/admin/expenses/{device_uuid}` | Delete expense and its corrections |
| CRUD | `/admin/glossary` | Manage glossary entries |
| CRUD | `/admin/integration/keys` | Manage integration API keys |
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
npx vite build       # Production build (use this, not npm run build — skips tsc)
npx tsc --noEmit     # Type check only
```

### Testing
```bash
docker compose exec api pytest                    # All backend tests (unit + integration)
docker compose exec api pytest tests/unit/        # Unit tests only
docker compose exec api pytest tests/integration/ # Integration tests only

# Smoke tests — hit the live production API (env vars passed via -e flags)
docker compose exec \
  -e SMOKE_BASE_URL=https://omarahmedayoub.xyz \
  -e SMOKE_EMPLOYEE_EMAIL=employee@pillars.app \
  -e "SMOKE_EMPLOYEE_PASSWORD=Employee2026!" \
  -e SMOKE_ADMIN_EMAIL=admin@pillars.app \
  -e "SMOKE_ADMIN_PASSWORD=Admin2026!" \
  api pytest tests/smoke/ -v

# Include AI smoke tests (costs OpenAI tokens)
# Add -e SMOKE_RUN_AI=true to the above command

# Clear rate limits between smoke runs (the rate-limit test poisons the IP)
docker compose exec api python -c "
from sqlalchemy import create_engine, text
e = create_engine('postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db')
with e.connect() as c: c.execute(text('DELETE FROM rate_limit_attempts')); c.commit()
"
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
| `PILLARS_ENVIRONMENT` | NO | `development` | Set to `production` to disable `/docs`, `/redoc`, `/openapi.json` |
| `POSTGRES_DB` | YES | `pillars_dev` | Database name |
| `POSTGRES_USER` | YES | `pillars` | Database user |
| `POSTGRES_PASSWORD` | YES | `dev_password` | Database password |
| `PILLARS_MAIL_SERVER` | NO | `""` | SMTP server for password setup/reset emails |
| `PILLARS_MAIL_PORT` | NO | `587` | SMTP port |
| `PILLARS_MAIL_USERNAME` | NO | `""` | SMTP username |
| `PILLARS_MAIL_PASSWORD` | NO | `""` | SMTP password |
| `PILLARS_MAIL_FROM` | NO | `""` | Sender address |
| `PILLARS_APP_URL` | NO | `""` | Base URL for email links |
| `PILLARS_WEBAUTHN_RP_ID` | NO | `""` | WebAuthn relying party ID (e.g. `omarahmedayoub.xyz`) |
| `PILLARS_WEBAUTHN_ORIGIN` | NO | `""` | WebAuthn origin (e.g. `https://omarahmedayoub.xyz`) |

## Runtime Configuration (Admin-Managed)

The `app_config` table stores runtime settings. Frontend fetches via `GET /api/config/client`:

| Key | Default | Controls |
|-----|---------|----------|
| `ai.allowed_categories` | Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other | Category list in ReviewForm |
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
| `/record` | RecordPage | Voice/camera capture → AI transcription; "Review Expense" appears when image captured (no voice required) |
| `/review?expense=<uuid>` | ReviewPage | Review AI draft or edit existing expense |
| `/settings` | SettingsPage | Theme, status labels, logout |
| `/login` | LoginPage | Email + password login |
| `/forgot-password` | ForgotPasswordPage | Request password reset (anti-enumeration — always shows success) |
| `/setup-password?token=<t>` | SetupPasswordPage | Initial password setup via emailed token |
| `/reset-password?token=<t>` | ResetPasswordPage | Password reset via emailed token |
| `/admin/*` | AdminApp | Lazy-loaded admin dashboard |

### Navigation Flow
- **ReviewPage** has a sticky top header with a back arrow → navigates to `/expenses`
- **ReviewPage confirm** — new drafts (status `draft`) navigate to `/record`; edits (status `pending_sync`/`synced`/`error`) navigate to `/expenses`
- **ReviewPage cancel** — uses `navigate(-1)` (browser back)
- **ExpensesPage** cards → tap navigates to `/review?expense=<uuid>`
- **HomePage** recent expenses → tap navigates to `/review?expense=<uuid>`
- **HomePage** "Record" button → `/record`; "View All" → `/expenses`

## Production Deployment

- **URL**: `https://omarahmedayoub.xyz` (VPS IP: `46.202.189.243`)
- **Reverse proxy**: Traefik v2.11 (`traefik` container, network `omar_web`)
  - Routes all traffic for `omarahmedayoub.xyz` to `pillars-api:8000`
  - TLS via Let's Encrypt (`mytlschallenge` resolver)
  - HTTP → HTTPS redirect is automatic
- **API container**: `pillars-api` on networks `fet_backend-net` + `omar_web`
- **SPA serving**: FastAPI serves `dist/` bind-mounted at `/app/static` — no Nginx container
- **Docs blocked in production**: `PILLARS_ENVIRONMENT=production` disables `/docs`, `/redoc`, `/openapi.json`

### Production Accounts

| Role | Name | Email | Password |
|------|------|-------|----------|
| Admin | Admin | `admin@pillars.app` | `Admin2026!` |
| Employee | Smoke Employee | `employee@pillars.app` | `Employee2026!` |

### Re-creating Accounts
```bash
# Delete all employees and start fresh
docker compose exec api python -c "
from sqlalchemy import create_engine, text
e = create_engine('postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db')
with e.connect() as c: c.execute(text('DELETE FROM employees')); c.commit()
"
docker compose exec api python -m app.cli.create_admin --name "Admin" --pin 9999 --password "Admin2026!"
# Then create additional employees via the admin panel or admin API
```

## Design Principles

- **WhatsApp simplicity** — zero learning curve, content-first, obvious actions
- **One-thumb operable** — 48x48px touch targets, primary actions at thumb reach
- **Sunlight readable** — 7:1 contrast, bold states, dark mode for indoors
- **Speed over polish** — minimize taps, pre-fill aggressively with AI
- **Bilingual native** — Arabic RTL is default, logical properties everywhere
- **Offline-first** — all data saved to IndexedDB before any network request

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
<!-- SPECKIT END -->

## Design Context

Strategic and visual design context for this project lives in two root files, consumed by the `impeccable` skill and any frontend work:

- **`PRODUCT.md`** — register, users, purpose, brand personality ("Confident, calm, fast"), anti-references (generic SaaS / Mint-Expensify / Western fintech / Material reference app), design principles, accessibility targets.
- **`DESIGN.md`** — Cairo Dusk visual system. Creative North Star: *"The Cairo Dusk Dashboard"*. Streetlight Ember (#EC5A2E) is the single accent, used ≤10% of any screen. Flat by default; depth via the `surface-container` tonal ladder, not shadows. IBM Plex Sans for Latin + Arabic. 48px minimum interactive height. The expense-card 4px inline-start category stripe is the one sanctioned side-stripe — all other colored side-borders are forbidden.
- **`.impeccable/design.json`** — machine-readable sidecar (component HTML/CSS snippets, tonal ramps, motion/shadow tokens) for tooling.

Read these before frontend work. Update them via `/impeccable teach` (PRODUCT.md) or `/impeccable document` (DESIGN.md) — never edit by hand if regenerable.
