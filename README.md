# Pillars Voice Ops

A bilingual (Arabic/English) offline-first PWA for field expense capture via voice. Event coordinators in Egypt record expenses by speaking into their phone; AI transcribes and extracts structured data; users review, correct, and the records sync to a PostgreSQL backend. Corrections feed back into the AI prompt so accuracy improves over time.

> For a non-technical overview of what the product does and why, see [BUSINESS.md](./BUSINESS.md).

---

## Table of Contents

1. [Architecture](#architecture)
2. [Tech Stack](#tech-stack)
3. [Repository Layout](#repository-layout)
4. [Quick Start (Local Dev)](#quick-start-local-dev)
5. [Configuration / Environment Variables](#configuration--environment-variables)
6. [Database Schema](#database-schema)
7. [API Reference](#api-reference)
8. [Frontend Routes](#frontend-routes)
9. [Runtime Configuration (Admin-Managed)](#runtime-configuration-admin-managed)
10. [Security Model](#security-model)
11. [Testing](#testing)
12. [Deployment](#deployment)
13. [Operational Runbook](#operational-runbook)

---

## Architecture

```
┌──────────────────────┐        ┌────────────────────────────────┐
│  PWA  (browser)      │ HTTPS  │  Traefik   ──►  FastAPI (8000) │
│  React + Vite + Dexie│ ─────► │  TLS / LE       SPA + REST API │
│  IndexedDB offline   │        │                  │             │
└──────────────────────┘        │                  ▼             │
        ▲                       │            PostgreSQL 16       │
        │ background sync       │                  +             │
        │ (when online)         │            ffmpeg + OpenAI     │
        └───────────────────────┘                                │
                                └────────────────────────────────┘
```

**Offline-first.** Every voice/photo capture is written to IndexedDB before any network call. A background sync service replays unsent records to the API with exponential backoff. Loss of connectivity never blocks data entry.

**Layered backend.** Routers → Services → Repositories. Routers may import services + schemas; services may import repositories + models; repositories may import models + session. No reverse imports.

**Single FastAPI process.** Serves both the REST API and the built PWA static bundle (`/app/static`). No separate Nginx.

---

## Tech Stack

### Frontend (constitutional — do not substitute)
- React 18 (functional components + hooks, TypeScript strict)
- Vite 6, vite-plugin-pwa v1 (Workbox `generateSW`, `registerType: 'autoUpdate'`)
- Tailwind CSS 4 via `@tailwindcss/vite`, CSS-first config with `@theme`
- Logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`) — never `pl-*`/`pr-*`
- react-i18next + `ar-u-nu-latn` locale (Western numerals enforced)
- Dexie.js v4 for IndexedDB, `useLiveQuery` for reactive queries
- `@simplewebauthn/browser` for biometric / passkey enrollment
- Self-hosted fonts (no CDN) for offline support

### Backend
- FastAPI 0.130+ async with lifespan context manager
- PostgreSQL 16 with `psycopg` 3 async driver (`postgresql+psycopg://`)
- SQLAlchemy 2.0 — `DeclarativeBase`, `Mapped[]`, `mapped_column()` (no legacy `Column()`)
- Alembic async migrations (currently 9 migrations: schema → ai_usage → admin → email/password → integration keys → expense location)
- Pydantic V2 + `pydantic-settings`
- OpenAI SDK — `gpt-4o-mini-transcribe` + `gpt-4o-mini`
- ffmpeg via `asyncio.create_subprocess_exec` for audio normalization
- slowapi for rate limiting, structlog for JSON logs
- bcrypt for password hashing, `python-jose` for JWT (HS256), `py-webauthn` for passkeys
- Docker Compose: `python:3.12-slim` + ffmpeg + `postgres:16-alpine`

---

## Repository Layout

```
fet/
├── backend/
│   ├── app/
│   │   ├── cli/              CLI tools (seed_config, create_admin)
│   │   ├── dependencies/     auth + rate-limit FastAPI dependencies
│   │   ├── models/           SQLAlchemy models (11 tables)
│   │   ├── repositories/     data access layer
│   │   ├── routers/          HTTP entrypoints (auth, ai, audio, expenses, etc.)
│   │   │   └── admin/        admin-only routers (employees, config, security, ...)
│   │   ├── schemas/          Pydantic request/response models
│   │   ├── services/         business logic
│   │   ├── utils/            signed URLs, cursor pagination
│   │   ├── ai_pricing.py     OpenAI per-token pricing
│   │   ├── config.py         Pydantic BaseSettings
│   │   ├── database.py       SQLAlchemy engine + session factory
│   │   ├── main.py           FastAPI app factory + SPA static serving
│   │   └── prompts.py        AI prompt templates
│   ├── alembic/versions/     migrations 001 → 009
│   └── tests/                unit + integration + smoke
├── src/
│   ├── admin/                lazy-loaded admin SPA at /admin/*
│   ├── components/           shared UI (OnboardingOverlay, BiometricEnrollPrompt, ...)
│   ├── contexts/             AuthContext, ThemeContext, ClientConfigContext
│   ├── db/                   Dexie schema, types, purge job
│   ├── hooks/                useVoiceRecorder, useSyncService, ...
│   ├── i18n/                 ar.json, en.json
│   ├── pages/                main app screens
│   └── services/             API client, sync service, location service, logger
├── dist/                     built frontend (bind-mounted into API container)
├── docker-compose.yml
├── docker-compose.prod.yml
├── docker-compose.override.yml
├── vite.config.ts
└── .env
```

---

## Quick Start (Local Dev)

```bash
# 1. Copy environment template and edit secrets
cp .env.example .env  # if you don't have one, see "Configuration" below

# 2. Bring up Postgres + API
docker compose up -d

# 3. Apply migrations + seed default config
docker compose exec api alembic upgrade head
docker compose exec api python -m app.cli.seed_config

# 4. Create the first admin
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" --pin 9999 --password "Admin2026!"

# 5. Start the frontend dev server (or use the bind-mounted dist)
npm install
npm run dev          # → http://localhost:5173
```

The PWA at `:5173` proxies `/api`, `/admin`, `/auth` to the API at `:8000`.

### Common commands

```bash
# Docker
docker compose up -d                      # Start all services
docker compose down                       # Stop (keep data)
docker compose down -v                    # Stop + delete DB volume
docker compose up -d --build api          # Rebuild API after code changes
docker compose logs -f api                # Follow API logs

# Database
docker compose exec api alembic upgrade head     # Apply migrations
docker compose exec api alembic downgrade -1     # Rollback one
docker compose exec api alembic history          # View history
docker compose exec api python -m app.cli.seed_config

# Frontend
npm run dev          # Vite dev server (port 5173)
npx vite build       # Production build (skips tsc)
npx tsc --noEmit     # Type check only
```

---

## Configuration / Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PILLARS_DATABASE_URL` | yes | — | `postgresql+psycopg://user:pass@host:port/db` |
| `PILLARS_SECRET_KEY` | yes | — | JWT + signed-URL HMAC key (rotate on compromise) |
| `PILLARS_OPENAI_API_KEY` | yes | — | OpenAI API key |
| `PILLARS_DB_POOL_SIZE` | no | `5` | DB connection pool size |
| `PILLARS_DB_MAX_OVERFLOW` | no | `15` | Max additional connections |
| `PILLARS_LOG_LEVEL` | no | `INFO` | Logging level |
| `PILLARS_APP_VERSION` | no | `0.1.0` | Version surfaced in `/health` |
| `PILLARS_ENVIRONMENT` | no | `development` | `production` disables `/docs`, `/redoc`, `/openapi.json`; enables HSTS |
| `PILLARS_ALLOWED_ORIGINS` | no | `""` | Comma-separated CORS origins. Empty = same-origin only |
| `PILLARS_TRUSTED_PROXY_IPS` | no | `""` | Comma-separated proxy IPs whose `X-Forwarded-For` is trusted |
| `PILLARS_JWT_EXPIRY_HOURS` | no | `8` | Employee JWT lifetime |
| `PILLARS_ADMIN_JWT_EXPIRY_HOURS` | no | `4` | Admin JWT lifetime |
| `PILLARS_AUTH_LOCKOUT_THRESHOLD` | no | `10` | Failed logins before account lock |
| `PILLARS_AUTH_SETUP_TOKEN_EXPIRY_HOURS` | no | `72` | Initial-password setup link TTL |
| `PILLARS_AUTH_RESET_TOKEN_EXPIRY_HOURS` | no | `1` | Password-reset link TTL |
| `PILLARS_AI_MAX_FILE_SIZE_MB` | no | `25` | Audio upload cap |
| `PILLARS_OPENAI_MAX_RETRIES` | no | `3` | OpenAI client retry count |
| `PILLARS_MAIL_SERVER` | no | `""` | SMTP host (empty disables outbound mail) |
| `PILLARS_MAIL_PORT` | no | `587` | SMTP port |
| `PILLARS_MAIL_USERNAME` | no | `""` | SMTP user |
| `PILLARS_MAIL_PASSWORD` | no | `""` | SMTP password |
| `PILLARS_MAIL_FROM` | no | `""` | Envelope-from address |
| `PILLARS_MAIL_FROM_NAME` | no | `Pillars Voice Ops` | Display name |
| `PILLARS_APP_URL` | no | `""` | Base URL used in email templates |
| `PILLARS_WEBAUTHN_RP_ID` | no | `""` | Relying party ID, e.g. `omarahmedayoub.xyz` |
| `PILLARS_WEBAUTHN_RP_NAME` | no | `Pillars Voice Ops` | Display name |
| `PILLARS_WEBAUTHN_ORIGIN` | no | `""` | Origin, e.g. `https://omarahmedayoub.xyz` |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | yes | — | Postgres init credentials |

---

## Database Schema

11 tables. All use SQLAlchemy 2.0 typed `Mapped[]` columns.

| Table | Migration | Purpose |
|---|---|---|
| `employees` | 001 + 006 | User accounts (email, password_hash, account_status, PIN hash legacy) |
| `expenses` | 001 + 009 | Expense records — amount, vendor, category, audio/image paths, geolocation |
| `corrections` | 001 | AI → human correction log; feeds prompt improvement |
| `entity_glossary` | 001 | Canonical vendor/product names with aliases |
| `rate_limit_attempts` | 001 | IP-based login throttling |
| `ai_usage_log` | 004 | Per-user OpenAI token usage and cost |
| `app_config` | 005 | Runtime configuration (key/value with categories) |
| `admin_audit_log` | 005 | Admin action audit trail |
| `auth_tokens` | 006 | One-time tokens for password setup/reset |
| `webauthn_credentials` | 006 | Per-user WebAuthn credentials |
| `integration_api_keys` | 007 | Hashed third-party integration credentials |

---

## API Reference

### Public

| Method | Path | Description |
|---|---|---|
| GET | `/health` | DB + ffmpeg health |
| GET | `/api/config/client` | Frontend feature flags + settings |

### Auth (no JWT)

| Method | Path | Description |
|---|---|---|
| POST | `/auth/login` | Email + password → JWT |
| POST | `/auth/forgot-password` | Send reset email (always 200, anti-enumeration) |
| POST | `/auth/setup-password` | Set initial password via setup token |
| POST | `/auth/reset-password` | Reset password via reset token |
| GET | `/auth/verify` | Validate JWT |
| POST | `/auth/webauthn/authenticate/begin` | Start passkey auth |
| POST | `/auth/webauthn/authenticate/complete` | Finish passkey auth |

### Protected (employee JWT)

| Method | Path | Description |
|---|---|---|
| POST | `/api/audio/normalize` | Convert audio to 16 kHz mono WAV |
| POST | `/api/ai/transcribe` | Arabic audio → text |
| POST | `/api/ai/extract` | Text → structured expense JSON |
| POST | `/api/ai/process` | Full pipeline (normalize → transcribe → extract) |
| POST | `/api/expenses` | Upload expense (audio + image both optional) |
| PUT | `/api/expenses/{uuid}` | Update own expense (403 if not owner) |
| POST | `/api/corrections/batch` | Sync corrections |
| POST | `/api/glossary/sync` | Sync entity glossary |
| POST | `/auth/webauthn/register/begin` | Start passkey registration |
| POST | `/auth/webauthn/register/complete` | Finish passkey registration |
| DELETE | `/auth/webauthn/credentials/{id}` | Remove a passkey |

### Integration API (`Authorization: Bearer <integration-key>`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/integration/v1/expenses` | List completed expenses (paginated, `since` filter) |
| GET | `/api/integration/v1/expenses/{uuid}` | Single expense by UUID |
| GET | `/api/integration/v1/files/{token}` | Audio/image via HMAC signed URL (token carries no path) |

### Admin (admin JWT)

| Method | Path | Description |
|---|---|---|
| POST | `/admin/auth/login` | Admin login |
| GET / POST / PATCH | `/admin/employees` | Manage employees |
| GET / PUT | `/admin/config` | Read / write runtime config |
| GET | `/admin/usage/*` | OpenAI usage and cost |
| GET | `/admin/expenses` | Browse expenses |
| PATCH | `/admin/expenses/{id}/status` | Change status (pending → completed) |
| GET | `/admin/expenses/{id}` | Detail + corrections |
| GET | `/admin/expenses/{id}/media/{type}` | Stream audio or image |
| DELETE | `/admin/expenses/{device_uuid}` | Delete expense + corrections |
| CRUD | `/admin/glossary` | Manage glossary |
| CRUD | `/admin/integration/keys` | Manage integration API keys |
| GET | `/admin/corrections` | Inspect correction patterns |
| GET / DELETE | `/admin/security/*` | Rate-limit attempts + audit log |
| GET | `/admin/system/*` | Health + system stats |

---

## Frontend Routes

| Path | Page | Description |
|---|---|---|
| `/` | HomePage | Today's total, recent expenses, record button |
| `/expenses` | ExpensesPage | Full list with status colors |
| `/record` | RecordPage | Voice + camera capture → AI transcription |
| `/review?expense=<uuid>` | ReviewPage | Review AI draft or edit existing |
| `/settings` | SettingsPage | Theme, status labels, logout |
| `/login` | LoginPage | Email + password |
| `/forgot-password` | ForgotPasswordPage | Anti-enumeration: always shows success |
| `/setup-password?token=<t>` | SetupPasswordPage | Initial password via emailed token |
| `/reset-password?token=<t>` | ResetPasswordPage | Reset via emailed token |
| `/admin/*` | AdminApp | Lazy-loaded admin dashboard |

**Navigation flow**

- ReviewPage has a sticky back arrow → `/expenses`.
- ReviewPage confirm — drafts (status `draft`) → `/record`; edits (`pending_sync`/`synced`/`error`) → `/expenses`.
- ReviewPage cancel — uses `navigate(-1)`.
- HomePage / ExpensesPage cards → `/review?expense=<uuid>`.

---

## Runtime Configuration (Admin-Managed)

The `app_config` table stores live settings. Frontend reads them via `GET /api/config/client`.

| Key | Default | Controls |
|---|---|---|
| `ai.allowed_categories` | Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other | Category list in ReviewForm |
| `feature.camera_capture_enabled` | `true` | Show camera on RecordPage |
| `feature.own_money_toggle_enabled` | `true` | Show "own money" toggle |
| `feature.status_labels_default` | `false` | Default status-label visibility |
| `frontend.max_recording_duration_seconds` | `120` | Max voice recording length |
| `frontend.sync_max_retries` | `10` | Retries before `permanently_failed` |
| `frontend.auto_purge_days` | `30` | Days before synced expenses purge from device |
| `ai.transcription_hint` | Arabic prompt | Whisper hint |
| `ai.extraction_system_prompt` | Full prompt | GPT extraction system prompt |

---

## Security Model

**Authentication**

- Email + password with bcrypt; account locks after `PILLARS_AUTH_LOCKOUT_THRESHOLD` failed logins (default 10).
- IP-based rate limiting on login: 5 attempts / 15 min window via `rate_limit_attempts`.
- JWT HS256 signed with `PILLARS_SECRET_KEY`. Employee tokens 8 h, admin tokens 4 h (configurable).
- One-time setup/reset tokens are stored hashed (SHA-256), single-use, with short TTL (reset = 1 h, setup = 72 h).
- WebAuthn / passkeys for second-factor or passwordless re-entry. Credentials stored per user with sign counter checks.
- Admin login uses the same flow but tokens carry `is_admin: true` and have shorter expiry.

**Authorization**

- `/api/expenses/{uuid}` PUT enforces ownership — owner only, otherwise 403. (Hardened in commit `ab76695`; previously a BOLA.)
- Admin endpoints require `is_admin` JWT claim.
- Integration API uses a **separate** auth dependency (Bearer integration key), separate rate-limit counter, and separate audit log entries. It does not share state with employee/admin auth.

**Transport & headers**

- TLS terminated at Traefik (Let's Encrypt). HTTP redirects to HTTPS.
- HSTS (`max-age=63072000; includeSubDomains; preload`) in production.
- CSP restricts script/style/img/connect; permits Google Maps embed for the admin location view.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` whitelist for geolocation/microphone/camera.
- CORS is **closed by default** (same-origin). `PILLARS_ALLOWED_ORIGINS` opens an explicit allowlist with credentials.

**File handling**

- Audio extensions are whitelisted (`.webm/.mp4/.m4a/.ogg/.wav/.mp3`); anything else is rewritten to `.webm`.
- Files are written under fixed, server-controlled directories keyed by `device_uuid`. The user-supplied filename never reaches the path body.
- Integration file downloads use HMAC-SHA256 signed URLs. The token contains `(uuid, file_type, expiry)` — **not** a path. The path is reconstructed server-side after `hmac.compare_digest` verification, making path traversal structurally impossible. Token TTL is short.

**Secrets**

- `PILLARS_SECRET_KEY` is used for both JWT signing and signed-URL HMAC. Rotate on compromise.
- Production accounts and credentials live in the operator's secret store, never in git.
- Database password lives in `POSTGRES_PASSWORD` and is read by docker compose only.
- `PILLARS_ENVIRONMENT=production` disables `/docs`, `/redoc`, `/openapi.json`.

**Audit & abuse**

- All admin actions and integration API calls write to `admin_audit_log` (integration writes via a fresh DB session so they survive request rollback).
- AI usage and cost are recorded per user in `ai_usage_log`.
- Login failures are logged with email + IP for forensics.

**Frontend**

- WebAuthn enrollment is offered after onboarding and re-offered after logout if not completed.
- The PWA is offline-first; sensitive caches (auth tokens) are **not** stored in the service worker — only in `localStorage`.
- Geolocation is captured at expense send time; the user is prompted once (Permissions API gate). Denial is silent — the expense still saves and syncs.

---

## Testing

```bash
# Unit + integration
docker compose exec api pytest
docker compose exec api pytest tests/unit/
docker compose exec api pytest tests/integration/

# Smoke (hits live API)
docker compose exec \
  -e SMOKE_BASE_URL=https://omarahmedayoub.xyz \
  -e SMOKE_EMPLOYEE_EMAIL=employee@pillars.app \
  -e "SMOKE_EMPLOYEE_PASSWORD=Employee2026!" \
  -e SMOKE_ADMIN_EMAIL=admin@pillars.app \
  -e "SMOKE_ADMIN_PASSWORD=Admin2026!" \
  api pytest tests/smoke/ -v

# Include AI smoke (costs OpenAI tokens)
# add: -e SMOKE_RUN_AI=true

# Clear rate-limit table between runs
docker compose exec api python -c "
from sqlalchemy import create_engine, text
e = create_engine('postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db')
with e.connect() as c: c.execute(text('DELETE FROM rate_limit_attempts')); c.commit()
"

# Frontend
npm test
npm run test:e2e
npx tsc --noEmit
```

---

## Deployment

- **URL:** `https://omarahmedayoub.xyz` (VPS `46.202.189.243`)
- **Reverse proxy:** Traefik v2.11 (`traefik` container on network `omar_web`), TLS via Let's Encrypt (`mytlschallenge` resolver), automatic HTTP→HTTPS redirect.
- **API container:** `pillars-api` on networks `fet_backend-net` + `omar_web`.
- **SPA:** `dist/` is bind-mounted to `/app/static`; FastAPI serves `index.html` for unknown paths.
- **Production hardening:** set `PILLARS_ENVIRONMENT=production` to disable docs and enable HSTS.

### Default production accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@pillars.app` | `Admin2026!` |
| Employee | `employee@pillars.app` | `Employee2026!` |

> **Rotate these passwords before exposing the service to real users.**

### Re-creating accounts

```bash
docker compose exec api python -c "
from sqlalchemy import create_engine, text
e = create_engine('postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db')
with e.connect() as c: c.execute(text('DELETE FROM employees')); c.commit()
"
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" --pin 9999 --password "Admin2026!"
```

---

## Operational Runbook

**Logs.** `docker compose logs -f api` — JSON via structlog. Filter by `request_id` for one trace.

**DB shell.** `docker compose exec db psql -U fet_user fet_db`

**Stuck rate limit.** Clear `rate_limit_attempts` (see Testing).

**Locked account.** Either `UPDATE employees SET account_status='active', failed_login_count=0 WHERE email=...` or trigger a password reset, which unlocks via `unlock_by_password_reset`.

**OpenAI cost spike.** Check `/admin/usage/*` or query `ai_usage_log`. Per-user rate limits live in slowapi config.

**Secret rotation.** Update `PILLARS_SECRET_KEY` and restart the API. All issued JWTs invalidate immediately, and all signed file URLs become invalid.
