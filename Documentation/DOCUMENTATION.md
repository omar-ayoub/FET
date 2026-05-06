# Pillars Voice Ops — Comprehensive Documentation

**Version**: 0.4.0
**Last Updated**: 2026-05-05
**Project Type**: Bilingual Offline-First Progressive Web App (PWA)
**Primary Use Case**: Voice-based expense tracking for event coordinators in Egypt

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Database Schema](#database-schema)
6. [Frontend Guide](#frontend-guide)
7. [Backend Guide](#backend-guide)
8. [API Reference](#api-reference)
9. [Setup & Installation](#setup--installation)
10. [Development Workflow](#development-workflow)
11. [Configuration & Runtime](#configuration--runtime)
12. [Testing](#testing)
13. [Security](#security)
14. [Troubleshooting](#troubleshooting)

---

## Project Overview

**Pillars Voice Ops** is a bilingual (Arabic/English) offline-first PWA for field expense capture
via voice input. Event coordinators record expenses by speaking, AI extracts structured data, users
review and correct, and data syncs to PostgreSQL when online.

### User Flow

1. **Record** — Hold device, speak expense in Arabic or English
2. **AI extraction** — gpt-4o-mini-transcribe + gpt-4o-mini extract vendor, amount, category
3. **Review & edit** — Pre-filled form; user corrects AI mistakes
4. **Save locally** — Stored in IndexedDB (works offline)
5. **Sync** — When online, pushed to PostgreSQL with idempotency via `device_uuid`
6. **Corrections feed back** — User edits improve future AI prompts via `corrections` table

### Key Features

- **Offline-first**: All data in IndexedDB before any network call
- **Voice input**: Hold-to-record, normalized to 16kHz WAV via ffmpeg
- **AI pipeline**: gpt-4o-mini-transcribe + gpt-4o-mini with dynamic system prompts
- **Bilingual**: Arabic RTL default + English, Western numerals enforced (`numberingSystem: 'latn'`)
- **Receipt photos**: Optional JPEG camera with HEIC→JPEG conversion
- **Progressive AI**: Corrections table + glossary feed back into prompts
- **Admin dashboard**: Runtime config, employees, usage analytics, security logs
- **Security**: Email + password (bcrypt), JWT sessions, account lockout, IP rate limiting, audit log
- **WebAuthn**: Biometric credential infrastructure (backend ready, frontend pending library)
- **Integration API**: Third-party read-only access to completed expenses with signed audio/image URLs and cursor pagination
- **User-friendly sync errors**: Human-readable error messages on expense cards and inside ReviewForm; shared `getSyncErrorMessage` utility in `src/utils/syncErrors.ts`

### Target Users

Event coordinators in Egypt: zero technical background, outdoors (sun/noise), basic Android/iOS.

---

## Architecture

### High-Level Flow

```
[User Records Expense]
    ↓ hold-to-record; stored as Blob in IndexedDB immediately
[Audio Normalization] → ffmpeg 16kHz mono WAV (POST /api/audio/normalize)
    ↓
[AI Pipeline]
    ├─ Transcribe  (POST /api/ai/transcribe  — gpt-4o-mini-transcribe)
    ├─ Extract     (POST /api/ai/extract     — gpt-4o-mini + system prompt)
    └─ Disambiguate (glossary lookup injected into prompt)
    ↓
[ReviewForm] — AI pre-filled, user edits, corrections captured
    ↓
[IndexedDB] — expenses, corrections, glossary  (Dexie.js)
    ↓
[Sync Service] — when navigator.onLine
    ├─ POST /api/expenses          → PostgreSQL (audio + image both optional)
    ├─ POST /api/corrections/batch → corrections table
    └─ POST /api/glossary/sync     → IndexedDB merge
```

### Layered Architecture

#### Frontend

```
Pages & Components (React 18)
    ↓
Hooks Layer  (business logic, Dexie queries)
    ↓
Services Layer  (apiClient, syncService, logger)
    ↓
DB Layer  (Dexie.js IndexedDB)
```

Data flows down (UI → DB); mutations flow up (DB → UI via `useLiveQuery`).

#### Backend

```
HTTP Routers  (FastAPI)
    ↓
Services  (business logic, OpenAI, ffmpeg)
    ↓
Repositories  (SQLAlchemy queries)
    ↓
Models  (SQLAlchemy ORM)
    ↓
PostgreSQL 16
```

**Import rule**: Routers → Services → Repositories → Models. No reverse imports.

### Authentication Flow

```
Employee:  email + password → POST /auth/login       → JWT (8h) → localStorage
Admin:     email + password → POST /admin/auth/login → Admin JWT (4h)

Password reset:
  User → POST /auth/forgot-password (always 200) → email with token
  User → GET  /reset-password?token=<t>           → ResetPasswordPage
  User → POST /auth/reset-password                → new password set → login
```

---

## Tech Stack

### Frontend

| Package | Version | Purpose |
|---------|---------|---------|
| react | ^18.3.1 | UI components (functional + hooks only) |
| react-dom | ^18.3.1 | DOM rendering |
| react-router-dom | ^7.1.1 | Client-side routing |
| typescript | ~5.6.2 | Strict type checking |
| vite | ^6.0.3 | Build tool + dev server |
| @tailwindcss/vite | ^4.2.2 | CSS-first styling (logical properties) |
| tailwindcss | ^4.0.0 | Utility CSS framework |
| vite-plugin-pwa | latest | Service worker + offline support |
| react-i18next | latest | AR/EN translations |
| i18next | ^24.2.2 | i18n engine |
| i18next-browser-languagedetector | ^8.0.2 | Language detection |
| dexie | ^4.3.0 | IndexedDB wrapper |
| dexie-react-hooks | ^4.2.0 | `useLiveQuery` reactive hook |
| browser-image-compression | ^2.0.2 | JPEG compression |
| heic2any | ^0.0.4 | HEIC→JPEG conversion |
| uuid | ^13.0.0 | Device UUID generation |

**Dev**: vitest ^2.1.8, playwright ^1.49.1, eslint ^9.17.0

### Backend

| Package | Version | Purpose |
|---------|---------|---------|
| fastapi | >=0.130.0 | Async HTTP API |
| uvicorn[standard] | >=0.29.0 | ASGI server |
| sqlalchemy[asyncio] | >=2.0.0 | ORM (Mapped[]/mapped_column()) |
| psycopg[binary] | >=3.1.0 | PostgreSQL async driver |
| alembic | >=1.13.0 | Schema migrations |
| pydantic-settings | >=2.13.0 | Config (BaseSettings V2) |
| structlog | >=24.1.0 | Structured JSON logging |
| python-jose[cryptography] | >=3.3.0 | JWT signing/verification |
| bcrypt | >=4.0.0 | PIN/password hashing |
| slowapi | ==0.1.9 | IP rate limiting |
| python-multipart | >=0.0.9 | File upload parsing |
| openai | >=1.0.0 | gpt-4o-mini API client |

**Infrastructure**: PostgreSQL 16, ffmpeg 7.1.3, Docker Compose, python:3.12-slim

---

## Project Structure

```
fet/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI factory + routers + middleware
│   │   ├── config.py                  # Pydantic BaseSettings
│   │   ├── database.py                # SQLAlchemy engine + async session
│   │   ├── logging_config.py          # structlog setup
│   │   ├── ai_pricing.py              # OpenAI cost lookup
│   │   ├── prompts.py                 # AI prompt templates (TRANSCRIPTION_HINT, etc.)
│   │   ├── cli/
│   │   │   ├── create_admin.py        # Create admin (PIN + password)
│   │   │   └── seed_config.py         # Seed app_config defaults
│   │   ├── models/                    # SQLAlchemy models (8 tables)
│   │   │   ├── base.py                # Base + TimestampMixin
│   │   │   ├── employee.py
│   │   │   ├── expense.py             # ExpenseStatus enum (9 values)
│   │   │   ├── correction.py
│   │   │   ├── entity_glossary.py
│   │   │   ├── rate_limit.py
│   │   │   ├── ai_usage.py
│   │   │   ├── app_config.py
│   │   │   └── admin_audit_log.py
│   │   ├── schemas/                   # Pydantic V2 request/response models
│   │   │   ├── auth.py, expenses.py, corrections.py
│   │   │   ├── ai.py, audio.py, glossary.py
│   │   │   └── admin_*.py             # Admin-specific schemas
│   │   ├── services/
│   │   │   ├── auth.py                # JWT, bcrypt
│   │   │   ├── ai_service.py          # OpenAI calls + token tracking
│   │   │   ├── audio.py               # ffmpeg normalization
│   │   │   ├── expense_service.py     # Expense CRUD + file handling
│   │   │   ├── correction_service.py
│   │   │   ├── glossary_service.py
│   │   │   ├── config_service.py
│   │   │   ├── health.py
│   │   │   ├── admin_service.py
│   │   │   └── admin_audit_service.py
│   │   ├── repositories/
│   │   │   ├── auth.py                # Employee lookup
│   │   │   ├── admin_repo.py
│   │   │   ├── usage_repo.py
│   │   │   └── context_repo.py        # App config retrieval
│   │   ├── routers/
│   │   │   ├── health.py, auth.py, audio.py
│   │   │   ├── ai.py                  # transcribe | extract | extract-image | process
│   │   │   ├── expenses.py, corrections.py, glossary.py
│   │   │   ├── config_public.py
│   │   │   └── admin/
│   │   │       ├── auth.py, employees.py, config.py
│   │   │       ├── usage.py, expenses.py, glossary.py
│   │   │       ├── corrections.py, security.py, system.py
│   │   │       └── __init__.py
│   │   └── dependencies/
│   │       ├── auth.py                # current_user dependency
│   │       └── rate_limit.py
│   ├── alembic/versions/              # 6 migrations (001–006)
│   ├── tests/
│   │   ├── conftest.py                # pytest fixtures + test DB setup
│   │   ├── unit/                      # 87 unit tests
│   │   └── integration/               # 53 integration tests
│   ├── Dockerfile                     # python:3.12-slim + ffmpeg
│   ├── prestart.sh                    # Run migrations then start server
│   └── requirements.txt
│
├── src/
│   ├── App.tsx                        # Root router + context providers
│   ├── main.tsx
│   ├── pages/
│   │   ├── LoginPage.tsx              # Email + password login
│   │   ├── ForgotPasswordPage.tsx     # Request reset (anti-enumeration)
│   │   ├── SetupPasswordPage.tsx      # Initial password setup via token
│   │   ├── ResetPasswordPage.tsx      # Password reset via token
│   │   ├── HomePage.tsx               # Dashboard
│   │   ├── RecordPage.tsx             # Voice recording
│   │   ├── ReviewPage.tsx             # AI pre-fill review form
│   │   ├── ExpensesPage.tsx           # Expense history
│   │   └── SettingsPage.tsx           # Language, theme, logout
│   ├── components/
│   │   ├── BaseLayout.tsx, Header.tsx, BottomNav.tsx
│   │   ├── ProtectedRoute.tsx
│   │   ├── OnboardingOverlay.tsx      # First-run 3-slide walkthrough
│   │   ├── BiometricEnrollPrompt.tsx  # Post-login biometric enrollment prompt
│   │   ├── ReviewForm.tsx             # Expense form (AI pre-fill, corrections)
│   │   ├── CameraCapture.tsx
│   │   ├── AudioLevelIndicator.tsx
│   │   ├── AudioPlayback.tsx
│   │   ├── AutocompleteSuggestions.tsx
│   │   ├── ErrorBoundary.tsx          # Top-level error boundary
│   │   ├── LanguageSwitcher.tsx
│   │   └── Spinner.tsx
│   ├── hooks/
│   │   ├── useCameraCapture.ts        # Photo capture, compression, HEIC→JPEG
│   │   ├── useCorrections.ts          # Load corrections for an expense
│   │   ├── useDiffEngine.ts           # Capture field-level corrections
│   │   ├── useExpenses.ts             # Expense CRUD + status transitions
│   │   ├── useGlossary.ts             # Glossary entries for autocomplete
│   │   ├── useHealthPoller.ts         # Poll /health, detect reconnection
│   │   ├── useLanguage.ts             # AR/EN language persistence
│   │   ├── useLogger.ts               # Hook wrapper around logger
│   │   ├── usePendingSyncCount.ts     # Count expenses awaiting sync
│   │   ├── useSyncService.ts          # Sync orchestration (upload, corrections, glossary)
│   │   ├── useTheme.ts                # light/dark/system theme
│   │   ├── useTranscription.ts        # Audio → transcription → extraction pipeline
│   │   └── useVoiceRecorder.ts        # Hold-to-record, audio levels, continue recording
│   ├── contexts/
│   │   ├── AuthContext.tsx            # JWT + employee state
│   │   ├── ClientConfigContext.tsx    # Runtime config from /api/config/client
│   │   └── ThemeContext.tsx
│   ├── services/
│   │   ├── apiClient.ts               # HTTP wrapper, JWT, retry logic
│   │   ├── authService.ts
│   │   ├── syncService.ts             # Expense + correction + glossary sync
│   │   ├── aiService.ts               # Call /api/ai/process
│   │   └── logger.ts                  # Structured client logging
│   ├── db/
│   │   ├── database.ts                # Dexie schema + version migrations
│   │   ├── types.ts                   # TypeScript types (LocalExpense, etc.)
│   │   ├── expenses.ts                # Expense CRUD
│   │   ├── corrections.ts             # Correction CRUD
│   │   ├── glossary.ts                # Glossary CRUD
│   │   ├── status-machine.ts          # ExpenseStatus transitions + validation
│   │   ├── uuid.ts                    # Device UUID generation
│   │   └── purge.ts                   # Auto-purge synced expenses
│   ├── utils/
│   │   ├── diffEngine.ts              # Field-level diff for corrections
│   │   ├── mimeDetection.ts
│   │   ├── imageCompression.ts
│   │   └── formatCurrency.ts
│   ├── i18n/
│   │   ├── index.ts                   # i18next init (ar-u-nu-latn locale)
│   │   ├── ar.json
│   │   └── en.json
│   └── admin/                         # Lazy-loaded at /admin/*
│       ├── AdminApp.tsx, AdminLayout.tsx, AdminSidebar.tsx
│       ├── AdminProtectedRoute.tsx
│       ├── pages/
│       │   ├── AdminLoginPage.tsx
│       │   ├── DashboardPage.tsx
│       │   ├── employees/EmployeeListPage.tsx + EmployeeDetailPage.tsx
│       │   ├── expenses/ExpenseListPage.tsx + ExpenseDetailPage.tsx
│       │   ├── config/ConfigPage.tsx
│       │   ├── usage/UsageDashboardPage.tsx
│       │   ├── glossary/GlossaryPage.tsx
│       │   ├── corrections/CorrectionsPage.tsx
│       │   ├── security/SecurityPage.tsx
│       │   └── system/SystemPage.tsx
│       ├── components/
│       │   ├── AdminTable.tsx, AdminCard.tsx, AdminBadge.tsx
│       │   ├── AdminModal.tsx, AdminConfirmDialog.tsx, AdminPageHeader.tsx
│       ├── contexts/AdminAuthContext.tsx
│       ├── services/adminApiClient.ts
│       └── i18n/admin-ar.json + admin-en.json
│
├── docker-compose.yml                 # Dev: api + db
├── docker-compose.override.yml        # Dev overrides (hot-reload, local DB URL)
├── docker-compose.prod.yml            # Production
├── Dockerfile.frontend                # Node → Nginx multi-stage
├── nginx.prod.conf                    # SPA + API proxy
├── vite.config.ts
├── tsconfig.json
├── package.json
├── .env                               # Secrets (never committed)
├── CLAUDE.md                          # Project constitution
└── Documentation/
    ├── DOCUMENTATION.md               # This file — comprehensive reference
    ├── API_QUICK_REFERENCE.md         # Curl-ready API examples
    ├── DEPLOYMENT.md                  # VPS production deployment guide
    └── CHANGELOG.md                   # Historical fixes and UX improvements
```

---

## Database Schema

### 8 Tables

#### 1. employees (Migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `pin_hash` | VARCHAR(255) | NULLABLE (legacy, kept for migration compatibility) |
| `email` | VARCHAR(255) | NULLABLE, UNIQUE |
| `password_hash` | VARCHAR(255) | NULLABLE |
| `account_status` | ENUM | NOT NULL, default `active` (`pending_setup`, `active`, `locked`, `deactivated`) |
| `failed_login_count` | INTEGER | NOT NULL, default 0 |
| `name` | VARCHAR(100) | NOT NULL |
| `is_active` | BOOLEAN | NOT NULL, default true |
| `is_admin` | BOOLEAN | NOT NULL, default false |
| `admin_password_hash` | VARCHAR(255) | NULLABLE |
| `created_at` | TIMESTAMP tz | NOT NULL, server_default now() |
| `updated_at` | TIMESTAMP tz | NOT NULL, onupdate now() |

Admins need both `is_admin=true` AND `admin_password_hash` set to log into `/admin`.

---

#### 2. expenses (Migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `device_uuid` | UUID | NOT NULL, UNIQUE (`uq_expenses_device_uuid`) |
| `employee_id` | INTEGER | NOT NULL, FK→employees(RESTRICT) |
| `amount` | NUMERIC(10,2) | NOT NULL |
| `currency` | VARCHAR(3) | NOT NULL, default 'EGP' |
| `vendor` | VARCHAR(255) | NULLABLE |
| `category` | VARCHAR(100) | NULLABLE |
| `project` | VARCHAR(100) | NULLABLE |
| `notes` | TEXT | NULLABLE |
| `audio_path` | VARCHAR(500) | NULLABLE (null when expense submitted without voice) |
| `image_path` | VARCHAR(500) | NULLABLE |
| `raw_transcription` | TEXT | NULLABLE |
| `status` | ENUM | NOT NULL, default 'pending' |
| `created_at` | TIMESTAMP tz | NOT NULL |
| `updated_at` | TIMESTAMP tz | NOT NULL |

**ExpenseStatus enum** (9 values):
`pending` | `processing` | `completed` | `failed` | `draft` | `pending_sync` | `synced` | `error` | `permanently_failed`

The first 4 (`pending`, `processing`, `completed`, `failed`) are the server-side states. The last 5 are client-side states used in IndexedDB and synced to the server on upload.

**Indexes**: `ix_expenses_employee_id`, `ix_expenses_status`, `ix_expenses_created_at`,
`ix_expenses_employee_id_status`, `ix_expenses_employee_id_created_at`

---

#### 3. corrections (Migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `expense_device_uuid` | UUID | NOT NULL, FK→expenses.device_uuid (CASCADE) |
| `field_name` | VARCHAR(50) | NOT NULL |
| `ai_value` | TEXT | NOT NULL — what AI extracted |
| `human_value` | TEXT | NOT NULL — what user corrected it to |
| `transcription_context` | TEXT | NULLABLE — raw transcription for context |
| `employee_id` | INTEGER | NOT NULL, FK→employees(RESTRICT) |
| `created_at` | TIMESTAMP tz | NOT NULL |

**Indexes**: `ix_corrections_expense_device_uuid`, `ix_corrections_employee_id`

Used by the admin dashboard to identify common AI errors and improve prompts.

---

#### 4. entity_glossary (Migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `field_name` | VARCHAR(50) | NOT NULL |
| `canonical_value` | VARCHAR(255) | NOT NULL |
| `aliases` | JSONB | NOT NULL, default '[]' |
| `usage_count` | INTEGER | NOT NULL, default 0 |
| `last_used_at` | TIMESTAMP tz | NULLABLE |
| `is_active` | BOOLEAN | NOT NULL, default true |

**Unique constraint**: `uq_entity_glossary_field_canonical` on (field_name, canonical_value)
**Index**: `ix_entity_glossary_field_name`

No `TimestampMixin` — uses standalone `last_used_at` only.

---

#### 5. rate_limit_attempts (Migration 001)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `ip_address` | VARCHAR(45) | NOT NULL |
| `attempted_at` | TIMESTAMP tz | NOT NULL, server_default now() |

**Index**: `ix_rate_limit_attempts_ip_attempted` on (ip_address, attempted_at)

Simple append-only log. Auth service counts rows for a given IP within the 15-minute window.
Older rows are pruned by `prune_expired_attempts()`.

---

#### 6. ai_usage_log (Migration 002)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `employee_id` | INTEGER | NULLABLE, FK→employees(SET NULL) |
| `model` | VARCHAR(80) | NOT NULL — e.g. 'gpt-4o-mini-transcribe' |
| `operation` | VARCHAR(40) | NOT NULL — 'transcription' or 'extraction' |
| `input_tokens` | INTEGER | NOT NULL, default 0 |
| `output_tokens` | INTEGER | NOT NULL, default 0 |
| `total_tokens` | INTEGER | NOT NULL, default 0 |
| `estimated_cost_usd` | FLOAT | NOT NULL, default 0.0 |
| `created_at` | TIMESTAMP tz | NOT NULL |

**Index**: `ix_ai_usage_log_employee_id`, `ix_ai_usage_log_created_at`

Insert failures are logged as warnings and swallowed — they must never block the AI response.

---

#### 7. app_config (Migration 005)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `config_key` | VARCHAR(100) | NOT NULL, UNIQUE |
| `config_value` | JSONB | NOT NULL |
| `description` | TEXT | NULLABLE |
| `category` | VARCHAR(50) | NOT NULL — 'prompt' \| 'ai' \| 'feature' \| 'frontend' |
| `updated_by` | INTEGER | NULLABLE, FK→employees(SET NULL) |
| `created_at` | TIMESTAMP tz | NOT NULL |
| `updated_at` | TIMESTAMP tz | NOT NULL |

**Indexes**: `ix_app_config_config_key`, `ix_app_config_category`

See [Configuration & Runtime](#configuration--runtime) for all keys.

---

#### 8. admin_audit_log (Migration 005)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, autoincrement |
| `admin_id` | INTEGER | NULLABLE, FK→employees(SET NULL) |
| `action` | VARCHAR(100) | NOT NULL |
| `target_type` | VARCHAR(50) | NOT NULL |
| `target_id` | VARCHAR(255) | NULLABLE |
| `old_value` | JSONB | NULLABLE |
| `new_value` | JSONB | NULLABLE |
| `ip_address` | VARCHAR(45) | NULLABLE |
| `created_at` | TIMESTAMP tz | NOT NULL |

**Indexes**: `ix_admin_audit_log_admin_id`, `ix_admin_audit_log_created_at`

---

### Relationship Diagram

```
employees (1)──(M) expenses
    │               │
    │               └──(M) corrections
    ├──(M) corrections
    ├──(M) ai_usage_log
    └──(M) admin_audit_log

rate_limit_attempts  ─ standalone
entity_glossary      ─ standalone
app_config           ─ standalone (key-value store)
```

---

## Frontend Guide

### Routes

| Route | Component | Auth |
|-------|-----------|------|
| `/login` | LoginPage | public — email + password |
| `/forgot-password` | ForgotPasswordPage | public — anti-enumeration |
| `/setup-password?token=<t>` | SetupPasswordPage | public — token gated |
| `/reset-password?token=<t>` | ResetPasswordPage | public — token gated |
| `/` | HomePage | employee JWT |
| `/expenses` | ExpensesPage | employee JWT |
| `/record` | RecordPage | employee JWT — voice or image-only |
| `/review?expense=<uuid>` | ReviewPage | employee JWT |
| `/settings` | SettingsPage | employee JWT |
| `/admin/login` | AdminLoginPage | public — email + password |
| `/admin` | DashboardPage | admin JWT |
| `/admin/employees` | EmployeeListPage | admin JWT |
| `/admin/employees/:id` | EmployeeDetailPage | admin JWT |
| `/admin/config` | ConfigPage | admin JWT |
| `/admin/usage` | UsageDashboardPage | admin JWT |
| `/admin/expenses` | ExpenseListPage | admin JWT |
| `/admin/expenses/:id` | ExpenseDetailPage | admin JWT |
| `/admin/glossary` | GlossaryPage | admin JWT |
| `/admin/corrections` | CorrectionsPage | admin JWT |
| `/admin/security` | SecurityPage | admin JWT |
| `/admin/system` | SystemPage | admin JWT |

### Navigation Flow

- **RecordPage** → confirm → `/review?expense=<uuid>`
- **ReviewPage** back arrow → `/expenses`
- **ReviewPage** confirm (new draft) → `/record`
- **ReviewPage** confirm (existing) → `/expenses`
- **ReviewPage** cancel → `navigate(-1)`
- **ExpensesPage** card tap → `/review?expense=<uuid>`
- **HomePage** recent expense tap → `/review?expense=<uuid>`

### Context Providers

**AuthContext** (`src/contexts/AuthContext.tsx`)
```typescript
{
  employee: Employee | null;
  isLoading: boolean;
  login(pin: string): Promise<void>;
  logout(): void;
}
```

**ClientConfigContext** (`src/contexts/ClientConfigContext.tsx`)
```typescript
{
  allowed_categories: string[];
  camera_capture_enabled: boolean;
  own_money_toggle_enabled: boolean;
  status_labels_default: boolean;
  max_recording_duration_seconds: number;
  sync_max_retries: number;
  auto_purge_days: number;
  default_language: 'ar' | 'en';
  default_theme: 'light' | 'dark' | 'system';
}
```

**ThemeContext** — dark/light/system mode, persisted to localStorage.

### Hooks Reference

| Hook | Returns | Purpose |
|------|---------|---------|
| `useVoiceRecorder()` | state, audioBlob, startRecording, stopRecording, continueRecording, … | Hold-to-record, audio levels, max-duration handling |
| `useCameraCapture()` | captureImage, imageBlob, … | Photo capture, JPEG compression, HEIC→JPEG |
| `useSyncService()` | isSyncing, lastSyncedAt, triggerSync | Sync expenses, corrections, glossary |
| `useExpenses()` | expenses, isLoading, add, update, delete | Dexie live query |
| `useCorrections(uuid)` | corrections | Load corrections for one expense |
| `useGlossary(field)` | entries | Autocomplete suggestions |
| `useDiffEngine()` | captureCorrections(ai, user, uuid) | Detect + persist field corrections |
| `useTranscription()` | transcribe, extractionResult, … | AI pipeline state machine |
| `useHealthPoller()` | isOnline, onReconnect | Periodic /health polling |
| `usePendingSyncCount()` | count | Badge on BottomNav |
| `useLanguage()` | lang, setLang | AR/EN toggle + localStorage |
| `useTheme()` | theme, setTheme | Theme toggle + localStorage |
| `useLogger()` | log | Client-side structured log entries |

### IndexedDB Schema (Dexie)

**expenses** table (`src/db/types.ts — LocalExpense`)
```typescript
{
  device_uuid: string;           // PK
  employee_id: number;
  amount: number | null;
  currency: string | null;
  vendor: string | null;
  category: string | null;
  description: string | null;
  expense_date: string | null;
  project: string | null;
  notes: string | null;
  paid_with_personal_funds: boolean;
  audio_blob: Blob | null;
  audio_mime_type: string | null;
  image_blob: Blob | null;
  extracted_data: ExtractedExpense | null;
  ai_extraction: AIExtractionSnapshot | null;
  raw_transcription: string | null;
  status: ExpenseStatus;         // 'draft'|'pending_sync'|'synced'|'error'|'permanently_failed'
  synced_at: Date | null;
  created_at: Date;
  updated_at: Date;
  retry_count: number;
  backoff_until: Date | null;
  last_failed_at: Date | null;
  failure_reason: string | null;
}
```

**corrections** table (`LocalCorrection`)
```typescript
{
  id?: number;
  expense_device_uuid: string;
  field_name: string;
  original_value: string;    // AI-produced value
  corrected_value: string;   // Human-corrected value
  is_synced: 0 | 1;
  created_at: Date;
}
```

**entityGlossary** table (`LocalGlossaryEntry`)
```typescript
{
  id?: number;
  field_name: string;
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  last_used_at: Date;
  created_at: Date;
}
```

### ExpenseStatus State Machine

```
draft
  └─→ pending_sync  (user confirms review)

pending_sync
  ├─→ synced           (upload success)
  ├─→ error            (upload failed, retries remain)
  └─→ permanently_failed (max retries exceeded)

error
  ├─→ pending_sync     (backoff expires, retry)
  └─→ permanently_failed

synced
  └─→ pending_sync     (user edits synced expense)
```

All transitions go through `transitionStatus()` in `src/db/status-machine.ts` — never set status directly.

### i18n Rules

- All UI text via `t()` — no hardcoded strings anywhere
- Language stored in `localStorage` key `pillars-lang` (`'ar'` | `'en'`)
- Default: Arabic RTL
- Number formatting: `ar-u-nu-latn` locale — Western numerals (0-9) only, never Arabic-Indic (٠-٩)

### Tailwind Rules

Use **logical properties** only (RTL-safe):

| Use | Never use |
|-----|-----------|
| `ps-4`, `pe-4` | `pl-4`, `pr-4` |
| `ms-auto`, `me-4` | `ml-auto`, `mr-4` |
| `text-start`, `text-end` | `text-left`, `text-right` |

Dark mode: class `dark` on `<html>` via ThemeContext.
iOS safe area: `env(safe-area-inset-*)` with `viewport-fit=cover`.
Touch targets: minimum 44×44px, primary actions 48×48px+.

---

## Backend Guide

### SQLAlchemy 2.0 Patterns

```python
# ✅ Required
from sqlalchemy.orm import Mapped, mapped_column

class Expense(Base, TimestampMixin):
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    vendor: Mapped[str | None] = mapped_column(String(255), nullable=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="RESTRICT")
    )

# ❌ Forbidden — legacy SQLAlchemy
amount = Column(Numeric)
```

### Pydantic V2 Patterns

```python
# ✅ Required
from pydantic import BaseModel, Field, ConfigDict

class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    amount: Decimal
    vendor: str | None

# ❌ Forbidden — V1 patterns
class Config:
    orm_mode = True
obj.dict()    # use obj.model_dump()
```

### Async/Await (All I/O is async)

```python
# ✅ Required
async def create_expense(db: AsyncSession, data: ExpenseCreateRequest) -> Expense:
    expense = Expense(**data.model_dump())
    db.add(expense)
    await db.commit()
    await db.refresh(expense)
    return expense

# ❌ Forbidden — blocks event loop
def create_expense(session, data):
    session.commit()
```

### Service Pattern

Services receive `AsyncSession` in constructor, call repositories, never import routers.

```python
class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repo = AuthRepository(session)

    async def authenticate_by_pin(self, pin: str, ip: str) -> Employee | None:
        employees = await self.repo.find_active_employees()
        for emp in employees:
            if bcrypt.checkpw(pin.encode(), emp.pin_hash.encode()):
                return emp
        return None
```

### Router Pattern

Routers are thin: parse request → call service → return response.

```python
@router.post("/api/expenses", status_code=201)
async def create_expense(
    metadata: str = Form(...),
    audio_file: UploadFile = File(...),
    image_file: UploadFile | None = File(None),
    employee: Employee = Depends(current_user),
    db: AsyncSession = Depends(get_session),
) -> ExpenseUploadResponse:
    data = ExpenseUploadMetadata.model_validate_json(metadata)
    expense, created = await upload_expense(db, employee.id, data, audio_file, image_file)
    return ExpenseUploadResponse.model_validate(expense)
```

### AI Prompts (app/prompts.py)

All prompt templates are constants in `prompts.py`. They are also overridable at runtime via
the `app_config` table (category `prompt`). The service calls `get_prompt_async()` to fetch the
runtime value with fallback to the hardcoded constant.

```python
TRANSCRIPTION_HINT: str = (
    "كارفور، سبينس، مترو، جنيه، ألف، فلوس، اشتريت، دفعت، "
    "فاتورة، مطعم، بنزين، كاميرا، ورق، كراسي، مشروع."
)
```

`build_extraction_prompt()` is async — it fetches glossary and corrections from the DB to inject
context into the system prompt. Token budget for injected context: 1500 tokens (750 each for
corrections and glossary sections).

### Migrations

```bash
# Auto-generate
docker compose exec api alembic revision --autogenerate -m "describe change"

# Apply
docker compose exec api alembic upgrade head

# Roll back one
docker compose exec api alembic downgrade -1

# View history
docker compose exec api alembic history
```

Migrations live in `backend/alembic/versions/`. The 5 current migrations:

| # | Name | Content |
|---|------|---------|
| 001 | init_schema | employees, expenses, corrections, entity_glossary, rate_limit_attempts |
| 002 | ai_usage_log | ai_usage_log table |
| 003–004 | (intermediate) | |
| 005 | admin_config | app_config, admin_audit_log |

---

## API Reference

### Public Endpoints

#### GET /health

```json
{
  "status": "healthy",
  "database": "connected",
  "ffmpeg": { "status": "available", "version": "ffmpeg version 7.1.3..." },
  "version": "0.1.0",
  "timestamp": "2026-05-03T20:00:00+00:00"
}
```

#### GET /api/config/client

Returns runtime config for the frontend. No auth required.

```json
{
  "allowed_categories": ["Food & Beverage", "Transport", "Supplies", "Venue", "Equipment", "Printing", "Staff", "Other"],
  "camera_capture_enabled": true,
  "own_money_toggle_enabled": true,
  "status_labels_default": false,
  "max_recording_duration_seconds": 120,
  "sync_max_retries": 10,
  "auto_purge_days": 30,
  "default_language": "ar",
  "default_theme": "system"
}
```

---

### Auth Endpoints

#### POST /auth/login

```json
// Request
{ "pin": "1234" }

// Response 200
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800,
  "employee_id": 1,
  "employee_name": "Ahmed"
}
```

Errors: 400 invalid format, 401 wrong PIN, 429 rate limited (5 attempts / 15 min)

#### GET /auth/verify

Returns `{ "employee_id": 1, "employee_name": "Ahmed" }` or 401.

---

### Protected Endpoints (Employee JWT)

Rate limits are **10 requests per minute** per user unless noted.

#### POST /api/audio/normalize

Multipart: `file` (binary audio). Returns `audio/wav` bytes (16kHz mono).
Errors: 400 invalid audio, 413 file >25MB, 422 ffmpeg error.

#### POST /api/ai/transcribe

Multipart: `file` (WAV). Returns `{ "transcription": "..." }`.

#### POST /api/ai/extract

```json
// Request
{ "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه" }

// Response 200
{
  "vendor": "KFC",
  "amount": 35.0,
  "currency": "EGP",
  "category": "Food & Beverage",
  "project": null,
  "notes": null
}
```

#### POST /api/ai/extract-image

Multipart: `file` (JPEG image of receipt). Returns same structure as `/extract`.

#### POST /api/ai/process

Full pipeline in one call: normalize → transcribe → extract.

Multipart: `file` (any audio). Returns:
```json
{
  "transcription": "...",
  "expense": { "vendor": "KFC", "amount": 35.0, ... },
  "extraction_error": null
}
```
`extraction_error` is non-null if extraction fails but transcription succeeded.

#### POST /api/expenses

Multipart:
- `metadata` — JSON string (see `ExpenseUploadMetadata` schema)
- `audio_file` — binary (required)
- `image_file` — binary (optional)

Returns expense record. Idempotent on `device_uuid` — duplicate returns existing record.

#### PUT /api/expenses/{device_uuid}

Same multipart format. Updates existing expense, replaces files if provided.
Returns 404 if `device_uuid` not found.

#### POST /api/corrections/batch

```json
// Request
{
  "corrections": [
    {
      "expense_device_uuid": "550e8400-...",
      "field_name": "vendor",
      "original_value": "kfc",
      "corrected_value": "KFC"
    }
  ]
}

// Response 200
{ "synced": 1, "failed": 0 }
```

#### POST /api/glossary/sync

```json
// Request — send local glossary for merge
{ "entries": [...] }

// Response — server's canonical glossary
{ "entries": [{ "field_name": "vendor", "canonical_value": "KFC", "aliases": ["kfc", "كنتاكي"] }] }
```

---

### Admin Endpoints (Admin JWT)

Admin JWT is obtained via `POST /admin/auth/login` (PIN + password, 4h expiry).

#### POST /admin/auth/login

```json
{ "pin": "1234", "password": "admin_secret" }
// Response: { "access_token": "...", "expires_in": 14400 }
```
Password must be ≥6 characters.

#### Employees

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/employees` | List all (paginated) |
| POST | `/admin/employees` | Create (409 on duplicate PIN) |
| GET | `/admin/employees/:id` | Employee detail |
| PATCH | `/admin/employees/:id` | Update name, is_active, admin_password |
| GET | `/admin/employees/:id/expenses` | Paginated expense list |
| GET | `/admin/employees/:id/usage` | AI usage summary |

#### Config

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/config` | All config entries |
| GET | `/admin/config/:key` | Single entry |
| PUT | `/admin/config/:key` | Update value (logged to audit) |

#### Expenses

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/expenses` | List (filters: status, employee_id, category, date range, search) |
| GET | `/admin/expenses/stats` | Aggregate stats |
| GET | `/admin/expenses/:id` | Detail with corrections |
| PATCH | `/admin/expenses/:id/status` | Override status |

#### Glossary

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/glossary` | List (paginated, filter by field_name) |
| POST | `/admin/glossary` | Create entry |
| PUT | `/admin/glossary/:id` | Update canonical + aliases |
| DELETE | `/admin/glossary/:id` | Delete (204) |

#### Corrections

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/corrections` | List (paginated) |
| GET | `/admin/corrections/patterns` | Aggregated correction patterns |

#### Usage

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/usage/summary` | Overall token/cost summary |
| GET | `/admin/usage/by-operation` | Breakdown by operation type |
| GET | `/admin/usage/timeseries` | Time series (day/week/month granularity) |
| GET | `/admin/usage/totals` | All-time totals |

#### Security

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/security/rate-limits` | Active IP lockouts |
| DELETE | `/admin/security/rate-limits/:ip` | Clear lockout for IP |
| GET | `/admin/security/audit-log` | Admin action history (paginated) |

#### System

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/system/health` | Extended health (DB latency, ffmpeg version) |
| GET | `/admin/system/stats` | Record counts, storage usage |

---

## Setup & Installation

### Prerequisites

- Docker + Docker Compose
- Node.js 20+ (frontend dev)
- `.env` file (see [Environment Variables](#environment-variables))

### Quick Start

```bash
# 1. Start services
docker compose up -d

# 2. Run migrations
docker compose exec api alembic upgrade head

# 3. Seed default config
docker compose exec api python -m app.cli.seed_config

# 4. Create first admin
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" --pin 1234 --password "admin123"

# 5. Frontend dev server
npm install && npm run dev
```

---

## Development Workflow

### Backend

```bash
docker compose up -d                          # Start services
docker compose logs -f api                    # Follow logs
docker compose exec api pytest                # Run all tests
docker compose exec api pytest tests/unit/    # Unit tests only
docker compose up -d --build api              # Rebuild after code changes
docker compose exec db psql -U fet_user -d fet_db  # DB shell
```

### Frontend

```bash
npm run dev          # Dev server (port 5173, hot reload)
npm run build        # Production build
npx tsc --noEmit     # Type check only
```

### Common Dev Tasks

```bash
# Create migration after model change
docker compose exec api alembic revision --autogenerate -m "add column X"
docker compose exec api alembic upgrade head

# Update runtime config
docker compose exec db psql -U fet_user -d fet_db \
  -c "UPDATE app_config SET config_value = '\"new value\"' WHERE config_key = 'ai.allowed_categories';"

# View AI usage
docker compose exec db psql -U fet_user -d fet_db \
  -c "SELECT operation, SUM(total_tokens), SUM(estimated_cost_usd) FROM ai_usage_log GROUP BY operation;"
```

---

## Configuration & Runtime

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PILLARS_DATABASE_URL` | YES | — | `postgresql+psycopg://user:pass@host:port/db` |
| `PILLARS_SECRET_KEY` | YES | — | JWT signing key (32+ chars) |
| `PILLARS_OPENAI_API_KEY` | YES | — | OpenAI API key |
| `PILLARS_JWT_EXPIRY_HOURS` | NO | `8` | Employee JWT expiry |
| `PILLARS_ADMIN_JWT_EXPIRY_HOURS` | NO | `4` | Admin JWT expiry |
| `PILLARS_DB_POOL_SIZE` | NO | `5` | SQLAlchemy pool size |
| `PILLARS_DB_MAX_OVERFLOW` | NO | `15` | Max overflow connections |
| `PILLARS_LOG_LEVEL` | NO | `INFO` | structlog level |
| `PILLARS_APP_VERSION` | NO | `0.1.0` | Shown in /health |
| `PILLARS_ENVIRONMENT` | NO | `development` | |
| `PILLARS_OPENAI_MAX_RETRIES` | NO | `3` | OpenAI SDK retries |
| `PILLARS_AI_MAX_FILE_SIZE_MB` | NO | `25` | Max audio/image upload |
| `POSTGRES_DB` | YES | `pillars_dev` | Database name |
| `POSTGRES_USER` | YES | `pillars` | Database user |
| `POSTGRES_PASSWORD` | YES | — | Database password |

### Runtime Config Keys (app_config table)

Seeded by `python -m app.cli.seed_config`. Editable via `/admin/config`.

#### Category: prompt

| Key | Default | Description |
|-----|---------|-------------|
| `prompt.transcription_hint` | Arabic keyword list | Whisper hint string |
| `prompt.extraction_system` | Full extraction prompt | gpt-4o-mini system message |
| `prompt.extraction_retry_prefix` | Retry instruction | Prepended on second attempt |
| `prompt.known_vendors_header` | Section header string | Header for glossary context |
| `prompt.past_corrections_header` | Section header string | Header for corrections context |
| `prompt.known_entities_header` | Section header string | Header for entity context |

#### Category: ai

| Key | Default | Description |
|-----|---------|-------------|
| `ai.allowed_categories` | `["Food & Beverage", "Transport", "Supplies", "Venue", "Equipment", "Printing", "Staff", "Other"]` | Categories in ReviewForm |
| `ai.max_retries` | `3` | GPT extraction retry count |
| `ai.max_file_size_mb` | `25` | Max upload size |
| `ai.pricing.gpt4o_mini_transcribe_input` | `0.000006` | $ per input token |
| `ai.pricing.gpt4o_mini_input` | `0.00000015` | $ per input token |
| `ai.pricing.gpt4o_mini_output` | `0.0000006` | $ per output token |

#### Category: feature

| Key | Default | Description |
|-----|---------|-------------|
| `feature.camera_capture_enabled` | `true` | Show camera on RecordPage |
| `feature.own_money_toggle_enabled` | `true` | Show "own money" in ReviewForm |
| `feature.status_labels_default` | `false` | Default for status label display |

#### Category: frontend

| Key | Default | Description |
|-----|---------|-------------|
| `frontend.max_recording_duration_seconds` | `120` | Max voice recording length |
| `frontend.sync_max_retries` | `10` | Retries before permanently_failed |
| `frontend.auto_purge_days` | `30` | Days after sync before purge |
| `frontend.default_language` | `ar` | App default language (`ar` \| `en`) |
| `frontend.default_theme` | `system` | App default theme (`light` \| `dark` \| `system`) |

---

## Testing

### Backend Tests (140 tests total)

```bash
docker compose exec api pytest              # All tests
docker compose exec api pytest tests/unit/  # Unit only (87 tests)
docker compose exec api pytest -v -k "test_transcribe"  # Filter by name
```

**Test DB**: Uses `TEST_DATABASE_URL` env var (separate `fet_test` database).
Integration tests run Alembic migrations on the test DB and clean up per test.

### Frontend Tests

```bash
npm run test           # Vitest unit tests
npm run test:e2e       # Playwright end-to-end
npx tsc --noEmit       # Type check
```

### Test Structure

```
backend/tests/
├── conftest.py              # test_engine, async_client, auth_headers fixtures
├── unit/
│   ├── test_ai_service.py   # build_extraction_prompt, transcribe, extract (async)
│   ├── test_expense_service.py
│   ├── test_models.py       # Schema shape assertions (column counts, indexes)
│   ├── test_context_repo.py
│   ├── test_ai_usage.py
│   ├── test_audio_service.py
│   └── test_config.py
└── integration/
    ├── test_health.py
    ├── test_migrations.py   # 8 tables, 9 enum values, indexes
    ├── test_ai_extract.py
    ├── test_ai_transcribe.py
    ├── test_ai_process.py
    ├── test_audio_normalize_happy.py
    └── test_audio_normalize_errors.py
```

**Key patterns**:
- Integration test mocks use `MagicMock()` (not `AsyncMock()`) for OpenAI response objects, with concrete integer `usage.prompt_tokens` / `usage.completion_tokens`
- `build_extraction_prompt()` is async — tests must use `await` and `@pytest.mark.asyncio`

---

## Security

### Authentication Model

- **Employees**: 4-digit PIN → bcrypt hash → JWT (8h)
- **Admins**: PIN + admin_password → bcrypt hashes → Admin JWT (4h)
- **Rate limiting**: 5 failed attempts per IP per 15 minutes → lockout
- **JWT**: HS256, claims: `sub` (employee_id), `name`, `is_admin`, `iat`, `exp`

### Rate Limits

| Endpoint group | Limit |
|----------------|-------|
| `/auth/login` | 5/minute per IP |
| `/api/audio/normalize` | 10/minute per user |
| `/api/ai/*` | 10/minute per user |
| `/api/expenses` | 10/minute per user |

### Secrets

- All secrets via environment variables, never hardcoded
- `PILLARS_SECRET_KEY` must be 32+ characters (random)
- `admin_password_hash` is bcrypt-hashed, never stored plain

### Admin Audit Log

Every admin action (create/update/delete on employees, config, glossary) is written to
`admin_audit_log` with `old_value`, `new_value`, `ip_address`, and `admin_id`.

---

## Troubleshooting

### API won't start

```bash
docker compose logs api
# Common: wrong PILLARS_DATABASE_URL (check hostname matches docker service name 'db')
# Common: missing migrations (run: docker compose exec api alembic upgrade head)
```

### Database connection error

```bash
# Verify DB is healthy
docker compose ps
# Test connection
docker compose exec db psql -U fet_user -d fet_db -c "SELECT 1;"
```

### ffmpeg not found

```bash
docker compose exec api ffmpeg -version
# If missing, rebuild: docker compose up -d --build api
```

### JWT errors (401 on valid token)

- Check `PILLARS_SECRET_KEY` matches between processes
- Check token expiry (`jwt_expiry_hours`)
- Admin endpoints require admin JWT, not employee JWT

### Sync failures (expenses stuck in `error`)

```bash
# Check retry count and failure_reason in IndexedDB via browser DevTools
# Application → IndexedDB → pillars-db → expenses
# backoff_until: when it will retry next
```

### TypeScript errors

```bash
npx tsc --noEmit
# Common: ExpenseStatus mismatch between db/types.ts and usages
# Common: missing await on async hooks (build_extraction_prompt is async)
```

### Test DB auth failure

```bash
# Ensure TEST_DATABASE_URL in docker-compose.override.yml uses correct credentials
# Ensure fet_test database exists:
docker compose exec db psql -U fet_user -d fet_db -c "CREATE DATABASE fet_test;"
```
