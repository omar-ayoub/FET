# Production Deployment Guide

**Last Updated**: May 4, 2026
**VPS Provider**: Hostinger
**Domain**: `https://omarahmedayoub.xyz`

---

## Table of Contents

1. [VPS Access](#vps-access)
2. [Server Stack](#server-stack)
3. [VPS Folder Structure](#vps-folder-structure)
4. [Docker Architecture](#docker-architecture)
5. [Production Files](#production-files)
6. [Deployment Workflow](#deployment-workflow)
7. [Post-Deployment Setup](#post-deployment-setup)
8. [Credentials](#credentials)
9. [Useful Commands](#useful-commands)
10. [SSL / HTTPS](#ssl--https)
11. [Other Services on the VPS](#other-services-on-the-vps)
12. [Troubleshooting](#troubleshooting)
13. [Known Issues & Fixes](#known-issues--fixes)

---

## VPS Access

| Field | Value |
|-------|-------|
| **Provider** | Hostinger VPS |
| **IP** | `46.202.189.243` |
| **Hostname** | `srv807804` |
| **OS** | Ubuntu (Docker pre-installed) |
| **SSH Key** | `~/.ssh/github_actions_deploy` (ed25519, root access) |
| **SSH Command** | `ssh -i ~/.ssh/github_actions_deploy root@46.202.189.243` |

**Note**: Password authentication is disabled. Only key-based SSH works.

---

## Server Stack

### Installed on the VPS

| Software | Version | Purpose |
|----------|---------|---------|
| **Docker** | 20.10+ | Container runtime |
| **Docker Compose** | v2 (plugin) | Container orchestration |
| **Traefik** | v2.11 | Reverse proxy, TLS termination, Let's Encrypt |
| **PostgreSQL** | 16-alpine | Database (runs inside `pillars-db` container) |
| **Python** | 3.12-slim | Backend runtime (runs inside `pillars-api` container) |
| **ffmpeg** | 7.x | Audio normalization (installed in `pillars-api` container) |

> **No Nginx container** — FastAPI serves the React PWA static files directly via `StaticFiles` + a catch-all SPA handler. The `dist/` folder is bind-mounted into the API container as `/app/static`.

### Stack Diagram

```
Internet
    │
    ▼
┌─────────────────────────────────────────────┐
│  Traefik v2.11 (reverse proxy)              │
│  - Port 80 (HTTP → redirect to 443)        │
│  - Port 443 (HTTPS, TLS termination)       │
│  - Let's Encrypt auto-renewal              │
│  - Network: omar_web                        │
└──────────────┬──────────────────────────────┘
               │ (omar_web network)
               ▼
┌─────────────────────────────────────────────┐
│  pillars-api (FastAPI + uvicorn)            │
│  - Python 3.12 + ffmpeg                    │
│  - Serves React PWA from /app/static       │
│  - All /api/*, /auth/*, /admin/* routes    │
│  - OpenAI API calls (gpt-4o-mini)          │
│  - File uploads: /app/uploads/             │
│  - Networks: backend-net + omar_web        │
└──────────────┬──────────────────────────────┘
               │ (backend-net network)
               ▼
┌─────────────────────────────────────────────┐
│  pillars-db (PostgreSQL 16)                 │
│  - Data volume: pgdata                      │
│  - Network: backend-net only               │
└─────────────────────────────────────────────┘
```

---

## VPS Folder Structure

```
/home/omar/fet/                     # Project root on VPS
├── backend/
│   ├── app/                        # FastAPI application code
│   │   ├── cli/                    # CLI tools (seed_config, create_admin)
│   │   ├── dependencies/           # FastAPI dependencies (auth)
│   │   ├── models/                 # SQLAlchemy models (10 tables)
│   │   ├── repositories/           # Data access layer
│   │   ├── routers/
│   │   │   ├── admin/              # Admin API routes
│   │   │   ├── ai.py, audio.py     # AI pipeline + audio normalization
│   │   │   ├── auth.py             # Email + password authentication
│   │   │   ├── webauthn.py         # WebAuthn biometric endpoints
│   │   │   └── expenses.py, etc.
│   │   ├── schemas/                # Pydantic request/response models
│   │   ├── services/               # Business logic layer
│   │   ├── config.py               # App settings (Pydantic BaseSettings)
│   │   ├── database.py             # SQLAlchemy engine + session
│   │   ├── main.py                 # FastAPI app factory + SPA serving
│   │   └── prompts.py              # AI prompt templates
│   ├── alembic/                    # Database migrations (001-006)
│   ├── Dockerfile                  # API container image
│   ├── prestart.sh                 # Runs migrations + creates upload dirs on boot
│   └── requirements.txt
│
├── src/                            # React frontend source (used in build)
├── public/                         # Static assets (icons, manifest)
├── dist/                           # Built frontend (bind-mounted into container)
│
├── docker-compose.yml              # Production orchestration (2 services)
├── .env                            # Production secrets (NOT in git)
│
├── package.json                    # Frontend dependencies
├── vite.config.ts                  # Vite build config
└── index.html                      # SPA entry point
```

### Container Volumes

| Volume | Mount Path | Purpose |
|--------|-----------|---------|
| `pgdata` | `/var/lib/postgresql/data` (in `pillars-db`) | PostgreSQL data persistence |
| `uploads_data` | `/app/uploads` (in `pillars-api`) | Audio recordings + receipt images |
| `./dist` (bind) | `/app/static` (in `pillars-api`) | React PWA served by FastAPI |

### Upload Directory (inside `fet-api` container)

```
/app/uploads/
├── audio/          # Voice recordings (.webm)
│   ├── <device_uuid>.webm
│   └── ...
└── images/         # Receipt photos (.jpg)
    ├── <device_uuid>.jpg
    └── ...
```

Owner: `appuser:appuser` (uid 1000). Created by `prestart.sh` on container boot.

---

## Docker Architecture

### Networks

| Network | Type | Connected Containers | Purpose |
|---------|------|---------------------|---------|
| `omar_web` | External | Traefik, `pillars-api` | Traefik-facing (HTTPS ingress) |
| `backend-net` | Bridge | `pillars-api`, `pillars-db` | Database access (not exposed to internet) |

**Critical**: `pillars-api` bridges both networks. The `traefik.docker.network=omar_web` label tells Traefik which network IP to use for proxying.

### Containers

| Container | Image | Networks | Ports | Health Check |
|-----------|-------|----------|-------|-------------|
| `pillars-api` | Built from `./backend/Dockerfile` | `backend-net` + `omar_web` | 8000 (internal) | `GET /health` every 30s |
| `pillars-db` | `postgres:16-alpine` | `backend-net` only | 5432 (internal) | `pg_isready` every 10s |

### Container Dependencies

```
pillars-api depends_on → pillars-db (service_healthy)
```

Startup order: `pillars-db` → `pillars-api` (runs migrations via `prestart.sh`, then serves API + PWA)

---

## Production Files

### docker-compose.yml

Two-service stack (`pillars-api` + `pillars-db`) with health checks and Traefik labels.

Key configuration:
- **pillars-api**: Traefik labels for HTTPS routing, reads `.env`, mounts `uploads_data` + `./dist:/app/static:ro`
- **pillars-db**: PostgreSQL with persistent volume, `pg_isready` health check

### SPA Serving (FastAPI)

FastAPI serves the React PWA directly — no Nginx container. In `backend/app/main.py`:

```python
static_dir = "/app/static"
if os.path.isdir(static_dir):
    app.mount("/assets", StaticFiles(directory=f"{static_dir}/assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        return FileResponse(f"{static_dir}/index.html")
```

All API routes are registered before the catch-all, so `/api/*`, `/auth/*`, `/admin/*`, `/health` all resolve correctly.

### Frontend Build

Build the frontend locally on the VPS:
```bash
cd /home/omar/fet
npx vite build          # outputs to dist/
docker compose restart api   # picks up new dist/ bind mount
```

> Use `npx vite build` directly, NOT `npm run build` — the latter runs `tsc -b` first and may show type errors from test files that don't block the build.

### backend/Dockerfile

```
Base: python:3.12-slim
  - Install ffmpeg
  - pip install dependencies
  - Copy app code, alembic, tests
  - Create upload dirs (/app/uploads/audio, /app/uploads/images)
  - Create appuser (uid 1000), chown everything
  - Run as appuser
  - Entrypoint: prestart.sh → uvicorn
```

### backend/prestart.sh

Runs before uvicorn starts:
1. Creates upload directories (`mkdir -p /app/uploads/audio /app/uploads/images`)
2. Runs `alembic upgrade head` (applies pending migrations)
3. Starts uvicorn via `exec "$@"`

### .env (on VPS only, NOT in git)

```bash
# Database
PILLARS_DATABASE_URL=postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db
POSTGRES_DB=fet_db
POSTGRES_USER=fet_user
POSTGRES_PASSWORD=FetProd2026VpsSecure

# Security
PILLARS_SECRET_KEY=<generated-secret>
PILLARS_OPENAI_API_KEY=sk-...

# App
PILLARS_ENVIRONMENT=production
PILLARS_LOG_LEVEL=INFO
PILLARS_APP_VERSION=0.1.0
```

**Important**: The database password must NOT contain `%` or `@` characters — Alembic's configparser interprets `%` as interpolation syntax, causing `ValueError`.

**Optional** (mail + WebAuthn — leave unset unless email service is configured):
```bash
PILLARS_MAIL_SERVER=smtp.example.com
PILLARS_MAIL_PORT=587
PILLARS_MAIL_USERNAME=noreply@example.com
PILLARS_MAIL_PASSWORD=****
PILLARS_MAIL_FROM=noreply@example.com
PILLARS_APP_URL=https://omarahmedayoub.xyz
PILLARS_WEBAUTHN_RP_ID=omarahmedayoub.xyz
PILLARS_WEBAUTHN_ORIGIN=https://omarahmedayoub.xyz
```

---

## Deployment Workflow

### Initial Deployment (from Windows)

Since `rsync` is not available on Windows, use `tar` + `scp`:

```bash
# 1. Create tarball (exclude node_modules, .git, dist, etc.)
tar -czf fet-deploy.tar.gz \
  --exclude='node_modules' \
  --exclude='.git' \
  --exclude='__pycache__' \
  --exclude='.env' \
  --exclude='dist' \
  backend/ src/ public/ \
  docker-compose.yml \
  package.json package-lock.json vite.config.ts tsconfig.json \
  tsconfig.app.json tsconfig.node.json index.html

# 2. Upload to VPS
scp -i ~/.ssh/github_actions_deploy fet-deploy.tar.gz root@46.202.189.243:/home/omar/fet/

# 3. SSH and extract
ssh -i ~/.ssh/github_actions_deploy root@46.202.189.243
cd /home/omar/fet
tar -xzf fet-deploy.tar.gz && rm fet-deploy.tar.gz

# 4. Install frontend deps and build
npm ci
npx vite build          # outputs to dist/

# 5. Start containers (build API image)
docker compose up -d --build api
```

### Updating After Backend Changes

```bash
# On VPS (already SSH'd)
cd /home/omar/fet
docker compose up -d --build api    # rebuilds API image
```

### Updating After Frontend Changes

```bash
# On VPS (already SSH'd)
cd /home/omar/fet
npx vite build                      # rebuilds dist/
docker compose restart api          # picks up new static files
```

---

## Post-Deployment Setup

Run these after the first deployment (containers must be running):

```bash
# Apply database migrations (including migration 006 for email/password auth)
docker compose exec api alembic upgrade head

# Seed runtime config (20 config entries)
docker compose exec api python -m app.cli.seed_config

# Create admin user
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" --pin 9999 --password "Admin2026!"
```

---

## Credentials

### Application

| Access | Email | Password | URL |
|--------|-------|----------|-----|
| **Admin** | `admin@pillars.app` | `Admin2026!` | `https://omarahmedayoub.xyz/admin` |
| **Employee** | `employee@pillars.app` | `Employee2026!` | `https://omarahmedayoub.xyz` |

### Database

| Field | Value |
|-------|-------|
| **Database** | `fet_db` |
| **User** | `fet_user` |
| **Password** | `FetProd2026VpsSecure` |
| **Host** | `fet-db` (Docker internal) |
| **Port** | 5432 |

### SSH

```bash
ssh -i ~/.ssh/github_actions_deploy root@46.202.189.243
```

---

## Useful Commands

### Container Management

```bash
# Start all services
cd /home/omar/fet && docker compose up -d

# Rebuild API after backend code changes
docker compose up -d --build api

# Stop all services (keep data)
docker compose down

# Stop and delete data (CAUTION: deletes DB!)
docker compose down -v

# Restart a single service
docker compose restart api
```

### Logs

```bash
# Follow API logs
docker compose logs -f api

# Last 100 lines of API logs
docker compose logs --tail 100 api

# Errors only
docker compose logs api 2>&1 | grep -i error

# Database logs
docker compose logs db
```

### Database

```bash
# Run migrations
docker compose exec api alembic upgrade head

# Rollback one migration
docker compose exec api alembic downgrade -1

# View migration history
docker compose exec api alembic history

# Seed config
docker compose exec api python -m app.cli.seed_config

# Create admin user
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" --pin 9999 --password "Admin2026!"

# Direct SQL access
docker compose exec db psql -U fet_user -d fet_db

# Quick query
docker compose exec db psql -U fet_user -d fet_db -c "SELECT COUNT(*) FROM expenses;"
```

### Health Checks

```bash
# API health (from VPS, direct)
curl http://localhost:8000/health

# API health (from outside, through Traefik)
curl https://omarahmedayoub.xyz/health

# Container health status
docker inspect --format='{{json .State.Health}}' pillars-api | jq .
docker inspect --format='{{json .State.Health}}' pillars-db | jq .
```

### Disk Usage

```bash
# Check Docker disk usage
docker system df

# Check upload volume size
docker compose exec api du -sh /app/uploads/

# Check DB volume size
docker compose exec db du -sh /var/lib/postgresql/data/
```

### Network Debugging

```bash
# Check container IPs on each network
docker network inspect omar_web --format='{{range .Containers}}{{.Name}}: {{.IPv4Address}}{{"\n"}}{{end}}'
docker network inspect fet_backend-net --format='{{range .Containers}}{{.Name}}: {{.IPv4Address}}{{"\n"}}{{end}}'

# Test internal connectivity
docker compose exec api curl -s http://pillars-db:5432 || echo "TCP reachable"
```

---

## SSL / HTTPS

| Field | Value |
|-------|-------|
| **Provider** | Let's Encrypt (via Traefik) |
| **Domain** | `omarahmedayoub.xyz` |
| **Certificate** | Auto-renewed by Traefik's ACME challenge |
| **Valid Until** | May 22, 2026 (auto-renews before expiry) |
| **Entrypoint** | `websecure` (port 443) |
| **Cert Resolver** | `mytlschallenge` |

Traefik handles TLS termination. Traffic between Traefik and `fet-web` is plain HTTP over Docker's internal network.

---

## Other Services on the VPS

The VPS hosts multiple services sharing the `omar_web` Docker network with Traefik:

| Service | Domain | Stack |
|---------|--------|-------|
| **Pillars Voice Ops** (this project) | `omarahmedayoub.xyz` | React + FastAPI + PostgreSQL |
| **n8n** | `n8n.petsrepublic.shop` | Workflow automation |
| **WordPress** | `petsrepublic.shop` | CMS |
| **pillars-adv.com** | `pillars-adv.com` | Node.js (separate project) |
| **Stalwart Mail** | `mail.pillars-adv.com` | Mail server |

All services share the same Traefik instance for HTTPS. Each service has its own `traefik.http.routers.*` labels.

---

## Troubleshooting

### 504 Gateway Timeout

**Cause**: Traefik routing to the wrong Docker network IP.

When a container is on multiple networks (like `fet-web` on both `omar_web` and `fet-internal`), Traefik may pick the `fet-internal` IP, which it can't reach.

**Fix**: Ensure `traefik.docker.network=omar_web` label is set on `fet-web` in `docker-compose.prod.yml`.

### Container Won't Start — "exec prestart.sh: no such file"

**Cause**: Windows CRLF line endings in `prestart.sh`. The shebang `#!/bin/sh\r` is invalid on Linux.

**Fix**: The `Dockerfile` includes `RUN sed -i 's/\r$//' prestart.sh` as a safety net. If it recurs, convert the file to LF manually.

### Alembic ValueError on `%` in Password

**Cause**: Python's `configparser` interprets `%` as interpolation syntax in `alembic.ini`.

**Fix**: Avoid special characters (`%`, `@`, `!`) in the database password. The current password `FetProd2026VpsSecure` has no special chars.

### POST /api/expenses Returns 500

**Cause**: `/app/uploads` directory owned by `root` instead of `appuser`. The container runs as `appuser` (uid 1000) and can't create subdirectories.

**Fix**: Already applied in `backend/Dockerfile` and `prestart.sh`. For an existing deployment, run:
```bash
docker exec -u root pillars-api sh -c \
  "chown -R appuser:appuser /app/uploads && \
   mkdir -p /app/uploads/audio /app/uploads/images && \
   chown -R appuser:appuser /app/uploads"
```

### API Crashes on Startup — Pydantic Validation Error (Mail/WebAuthn fields)

**Cause**: Optional mail/WebAuthn env vars set to blank strings in docker-compose, causing Pydantic int parse failure on `PILLARS_MAIL_PORT`.

**Fix**: Remove optional mail/WebAuthn vars from `docker-compose.yml` entirely. They have safe defaults in `config.py` and should only be set when actually configured.

### User Sees Old PIN Login Page After Deploy

**Cause**: Service worker cached the old bundle. A new `dist/` exists but the browser's SW hasn't updated yet.

**Fix**: User should open the app in a private/incognito window, or press `Ctrl+Shift+R` to force a hard refresh and bypass the service worker cache.

### npm ci Fails in Docker Build — Missing package-lock.json

**Cause**: `.dockerignore` excluded `package-lock.json`.

**Fix**: Remove the `package-lock.json` line from `.dockerignore`.

### TypeScript Build Errors in Docker

**Cause**: `npm run build` runs `tsc -b && vite build`. Test files may have stale type errors.

**Fix**: `Dockerfile.frontend` uses `RUN npx vite build` directly (skips tsc). esbuild transpiles fine without type-checking.

---

## Known Issues & Fixes

### Issue Log

| # | Date | Issue | Root Cause | Fix |
|---|------|-------|-----------|-----|
| 1 | 2026-04-18 | SSH password denied | Only key auth enabled | Used `~/.ssh/github_actions_deploy` key |
| 2 | 2026-04-18 | `prestart.sh` "no such file" | CRLF line endings | `sed -i 's/\r$//' prestart.sh` in Dockerfile |
| 3 | 2026-04-18 | rsync unavailable | Windows host | Used `tar` + `scp` instead |
| 4 | 2026-04-18 | TypeScript build errors | Stale test types | Skip `tsc`, use `npx vite build` directly |
| 5 | 2026-04-18 | `npm ci` missing lock file | `.dockerignore` excluded it | Removed from `.dockerignore` |
| 6 | 2026-04-18 | Alembic `%` interpolation | Special chars in DB password | Changed password to avoid `%` and `@` |
| 7 | 2026-04-18 | 504 Gateway Timeout | Traefik multi-network routing | Added `traefik.docker.network=omar_web` label |
| 8 | 2026-04-18 | Expense sync 500 error | Upload dir owned by root | `chown` + Dockerfile fix + prestart.sh mkdir |
| 9 | 2026-05-04 | API crash on startup | Optional mail env vars blank → Pydantic int parse error on `PILLARS_MAIL_PORT` | Removed optional vars from docker-compose; all have defaults |
| 10 | 2026-05-04 | `py-webauthn` not found | Wrong PyPI name | Changed to `webauthn` in requirements.txt |
| 11 | 2026-05-04 | Users saw old PIN login page | Service worker cached old bundle | Rebuild `dist/`, restart API, users hard-refresh |
| 12 | 2026-05-04 | Image-only expenses stuck in `error` | Sync service required `audio_blob` | Made audio optional in both frontend and backend |
| 13 | 2026-05-05 | "Session expired" shown on expense re-send | `apiClient` threw `SyntaxError: Unexpected token '<'` on non-JSON responses; `getSyncErrorMessage` matched "token" in the error → false auth error | Added try/catch in `apiClient`; removed `r.includes('token')` check; extracted to `src/utils/syncErrors.ts` |
| 14 | 2026-05-05 | Expense sync 500 — `currency` NOT NULL | `LocalExpense.currency` is `string \| null`; DB column is `NOT NULL`; PUT sent `null` → `psycopg NotNullViolation` | Frontend: `expense.currency \|\| 'EGP'` in both upload/update; backend: `metadata.currency or existing.currency or 'EGP'` |

---

## Backup & Recovery

### Database Backup

```bash
# Create backup
docker compose exec db pg_dump -U fet_user -d fet_db > backup_$(date +%Y%m%d).sql

# Restore from backup
docker compose exec -T db psql -U fet_user -d fet_db < backup_20260504.sql
```

### Upload Files Backup

```bash
# Copy uploads from container to VPS host
docker cp pillars-api:/app/uploads/ /home/omar/backups/uploads_$(date +%Y%m%d)/

# Or compress directly
docker compose exec api tar -czf /tmp/uploads.tar.gz -C /app uploads/
docker cp pillars-api:/tmp/uploads.tar.gz /home/omar/backups/
```

### Full Recovery

```bash
# 1. Start fresh containers
cd /home/omar/fet
npx vite build
docker compose up -d --build api

# 2. Apply migrations
docker compose exec api alembic upgrade head

# 3. Restore database
docker compose exec -T db psql -U fet_user -d fet_db < backup.sql

# 4. Restore uploads
docker cp uploads_backup/ pillars-api:/app/uploads/
docker exec -u root pillars-api chown -R appuser:appuser /app/uploads
```

---

**End of Deployment Guide**
