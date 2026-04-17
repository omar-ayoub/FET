# Pillars Voice Ops — Comprehensive Documentation

**Version**: 0.1.0
**Last Updated**: April 14, 2026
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
13. [Deployment](#deployment)
14. [Security](#security)
15. [Troubleshooting](#troubleshooting)

---

## Project Overview

**Pillars Voice Ops** is a bilingual (Arabic/English) offline-first PWA designed for field expense capture via voice input. The system enables event coordinators with minimal technical background to:

1. **Record expenses** — Hold device and speak (Arabic or English)
2. **AI extraction** — GPT-4o-mini extracts structured data (vendor, amount, category)
3. **Review & edit** — User corrects AI mistakes using a simple form
4. **Sync to database** — When online, data syncs to PostgreSQL with conflict handling
5. **Admin dashboard** — Full operational dashboard for config, employees, usage analytics

### Key Features

- **Offline-first**: Works without internet; syncs when available
- **Voice input**: Hold-to-record audio, automatically normalized to 16kHz WAV
- **AI-powered**: GPT-4o-mini transcription + structured data extraction
- **Bilingual**: Arabic (RTL default) + English, with proper number formatting (Western numerals only)
- **Receipt photos**: Optional JPEG camera capture with auto-compression
- **Progressive corrections**: User corrections feed back into AI prompts for continuous improvement
- **Admin control**: Runtime config, employee management, usage tracking, security logs
- **Security**: PIN authentication + optional admin password, JWT sessions, rate limiting

### Target Users

Event coordinators in Egypt with:
- Zero technical background
- Thousands of expenses/day
- Working outdoors (sun, driving, loud environments)
- Basic smartphone (Android/iOS)

---

## Architecture

### High-Level Flow

```
[User Records Expense]
    ↓ (Voice recording held locally)
[Audio Normalization] (16kHz WAV, async)
    ↓
[AI Pipeline]
    ├─ Transcribe (gpt-4o-mini-transcribe)
    ├─ Extract (gpt-4o-mini + system prompt)
    └─ Vendor Disambiguation (glossary lookup)
    ↓
[Review Form] (AI pre-filled, user edits)
    ↓
[Local IndexedDB] (expenses, corrections, glossary)
    ↓
[Sync Service] (when online)
    ├─ POST /expenses → PostgreSQL
    ├─ POST /corrections → improvement log
    └─ GET glossary → IndexedDB merge
    ↓
[Backend Processing] (async, scalable)
```

### Layered Architecture

#### Frontend (React 18 + Vite)

```
User UI (Pages & Components)
    ↓
Hooks Layer (useSyncService, useVoiceRecorder, etc.)
    ↓
Services Layer (apiClient, syncService, logger)
    ↓
DB Layer (Dexie.js IndexedDB)
    ↓
Local Storage (browser)
```

**Design Principle**: Data flows down (UI → DB), mutations flow up (DB → UI via hooks).

#### Backend (FastAPI)

```
HTTP Layer (routers)
    ↓
Services Layer (business logic)
    ↓
Repository Layer (data access)
    ↓
Models Layer (SQLAlchemy ORM)
    ↓
PostgreSQL Database
```

**Design Rule**: Routers → Services → Repos (strict, no reverse imports).

### Authentication Flow

**Employee (Regular User)**:
```
PIN (4 digits)
    ↓
POST /auth/login
    ↓
JWT Token (8 hour expiry)
    ↓
Store in localStorage
    ↓
Attach to all /api/* requests
```

**Admin**:
```
PIN + Admin Password
    ↓
POST /admin/auth/login
    ↓
Admin JWT (4 hour expiry)
    ↓
Access /admin/* routes
```

---

## Tech Stack

### Constitutional Tech Stack (Do Not Substitute)

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend Framework** | React 18 | 18+ | UI components, hooks |
| **Build Tool** | Vite | 6.x+ | Fast dev server, production bundling |
| **Styling** | Tailwind CSS 4 | 4.x | CSS-first, logical properties |
| **PWA** | vite-plugin-pwa | 1.0+ | Service worker, offline support |
| **i18n** | react-i18next | Latest | Arabic/English translations |
| **Offline Storage** | Dexie.js | 4.x | IndexedDB wrapper |
| **Routing** | React Router | 6.x | Client-side navigation |
| **Type Safety** | TypeScript | Strict | Full type checking |
| **Backend** | FastAPI | 0.130+ | Async HTTP API |
| **ORM** | SQLAlchemy | 2.0+ | Data models, migrations |
| **Database** | PostgreSQL | 16 | Production data store |
| **Migrations** | Alembic | Latest | Schema versioning |
| **Config** | Pydantic V2 | 2.x | Settings validation |
| **AI** | OpenAI SDK | Latest | gpt-4o-mini transcribe/extract |
| **Audio** | ffmpeg | 7.1.3+ | 16kHz WAV conversion |
| **Rate Limiting** | slowapi | Latest | IP-based request throttling |
| **Logging** | structlog | Latest | Structured JSON logs |
| **Container** | Docker Compose | Latest | Orchestration |

---

## Project Structure

```
FET/
├── backend/                          # FastAPI backend
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                   # FastAPI factory, routers, middleware
│   │   ├── config.py                 # Pydantic settings
│   │   ├── database.py               # SQLAlchemy engine, session factory
│   │   ├── logging_config.py         # structlog setup
│   │   ├── ai_pricing.py             # OpenAI cost lookup table
│   │   ├── prompts.py                # AI system prompts (consolidation)
│   │   │
│   │   ├── cli/                      # Command-line tools
│   │   │   ├── create_admin.py       # Create admin user with PIN + password
│   │   │   └── seed_config.py        # Seed app_config table defaults
│   │   │
│   │   ├── models/                   # SQLAlchemy models (8 tables)
│   │   │   ├── base.py               # Base + TimestampMixin
│   │   │   ├── employee.py           # User accounts
│   │   │   ├── expense.py            # Expense records (stateful)
│   │   │   ├── correction.py         # AI correction log
│   │   │   ├── entity_glossary.py    # Vendor/product canonical names
│   │   │   ├── rate_limit.py         # IP-based login throttling
│   │   │   ├── ai_usage.py           # Per-user token usage tracking
│   │   │   ├── app_config.py         # Runtime config (key-value)
│   │   │   └── admin_audit_log.py    # Admin action audit trail
│   │   │
│   │   ├── schemas/                  # Pydantic request/response models
│   │   │   ├── auth.py               # Login request/response
│   │   │   ├── expenses.py           # Expense create/update
│   │   │   ├── corrections.py        # Correction batch sync
│   │   │   ├── ai.py                 # Transcribe/extract requests
│   │   │   ├── audio.py              # Audio normalization
│   │   │   ├── admin_*.py            # Admin-specific schemas
│   │   │   └── ...
│   │   │
│   │   ├── services/                 # Business logic
│   │   │   ├── auth.py               # JWT creation, password hashing
│   │   │   ├── ai_service.py         # OpenAI API calls + token tracking
│   │   │   ├── audio.py              # ffmpeg audio normalization
│   │   │   ├── expense_service.py    # Expense CRUD + sync logic
│   │   │   ├── correction_service.py # Correction processing
│   │   │   ├── glossary_service.py   # Vendor canonical names
│   │   │   ├── config_service.py     # Runtime config management
│   │   │   ├── health.py             # DB + ffmpeg health checks
│   │   │   ├── admin_service.py      # Admin operations
│   │   │   └── admin_audit_service.py # Audit logging
│   │   │
│   │   ├── repositories/             # Data access layer
│   │   │   ├── auth.py               # Employee lookup, auth checks
│   │   │   ├── admin_repo.py         # Admin CRUD operations
│   │   │   ├── usage_repo.py         # Token usage queries
│   │   │   ├── context_repo.py       # App config retrieval
│   │   │   └── __init__.py
│   │   │
│   │   ├── routers/                  # HTTP endpoints
│   │   │   ├── health.py             # GET /health
│   │   │   ├── auth.py               # POST /auth/login, GET /auth/verify
│   │   │   ├── audio.py              # POST /api/audio/normalize
│   │   │   ├── ai.py                 # POST /api/ai/transcribe|extract|process
│   │   │   ├── expenses.py           # POST /api/expenses, PUT /api/expenses/{uuid}
│   │   │   ├── corrections.py        # POST /api/corrections/batch
│   │   │   ├── glossary.py           # POST /api/glossary/sync
│   │   │   ├── config_public.py      # GET /api/config/client
│   │   │   └── admin/
│   │   │       ├── auth.py           # POST /admin/auth/login
│   │   │       ├── employees.py      # CRUD /admin/employees
│   │   │       ├── config.py         # GET/PUT /admin/config
│   │   │       ├── usage.py          # GET /admin/usage/*
│   │   │       ├── glossary.py       # CRUD /admin/glossary
│   │   │       ├── corrections.py    # GET /admin/corrections
│   │   │       ├── expenses.py       # GET /admin/expenses
│   │   │       ├── security.py       # GET/DELETE /admin/security/*
│   │   │       ├── system.py         # GET /admin/system/*
│   │   │       └── __init__.py
│   │   │
│   │   ├── dependencies/
│   │   │   ├── auth.py               # Dependency injection (current_user)
│   │   │   └── rate_limit.py         # slowapi rate limiter
│   │   │
│   │   └── __init__.py
│   │
│   ├── alembic/                      # Database migrations
│   │   ├── versions/
│   │   │   ├── 001_init_schema.py    # Initial tables
│   │   │   ├── 002_ai_usage_log.py   # Token tracking table
│   │   │   ├── 003_...py
│   │   │   ├── 004_...py
│   │   │   └── 005_admin_config.py   # Admin audit + config tables
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── alembic.ini
│   │
│   ├── tests/
│   │   ├── unit/                     # Unit tests
│   │   ├── integration/              # Integration tests (with DB)
│   │   └── conftest.py               # pytest fixtures
│   │
│   ├── Dockerfile                    # python:3.12-slim + ffmpeg
│   ├── requirements.txt              # Python dependencies
│   └── .dockerignore
│
├── src/                              # React frontend
│   ├── main.tsx                      # React DOM entry point
│   ├── App.tsx                       # Main router, context providers
│   ├── vite-env.d.ts                 # Vite type definitions
│   │
│   ├── pages/                        # Page components (routed)
│   │   ├── index.tsx                 # Exports all pages
│   │   ├── LoginPage.tsx             # PIN login form
│   │   ├── HomePage.tsx              # Dashboard with recent expenses
│   │   ├── RecordPage.tsx            # Voice recording UI
│   │   ├── ReviewPage.tsx            # AI pre-fill review form
│   │   ├── ExpensesPage.tsx          # Expense history + list
│   │   └── SettingsPage.tsx          # Language, theme, account
│   │
│   ├── components/                   # Reusable UI components
│   │   ├── BaseLayout.tsx            # Layout with header + bottom nav
│   │   ├── Header.tsx                # Top app bar with lang switcher
│   │   ├── BottomNav.tsx             # Bottom navigation (5 icons)
│   │   ├── ProtectedRoute.tsx        # Auth guard for app routes
│   │   ├── ReviewForm.tsx            # Expense form with AI pre-fill
│   │   ├── PinPad.tsx                # 4-digit PIN input (login)
│   │   ├── CameraCapture.tsx         # Photo capture + compression
│   │   ├── AudioLevelIndicator.tsx   # Visual audio level meter
│   │   ├── AudioPlayback.tsx         # Play recorded audio
│   │   ├── AutocompleteSuggestions.tsx # Dropdown for vendor autocomplete
│   │   ├── LanguageSwitcher.tsx      # AR/EN toggle
│   │   ├── Spinner.tsx               # Loading indicator
│   │   └── __tests__/                # Component unit tests
│   │
│   ├── hooks/                        # Custom React hooks
│   │   ├── useVoiceRecorder.ts       # Hold-to-record, MIME detection
│   │   ├── useCameraCapture.ts       # Photo capture + HEIC conversion
│   │   ├── useSyncService.ts         # Offline sync orchestration
│   │   ├── useExpenses.ts            # Dexie live query for expenses
│   │   ├── useCorrections.ts         # Correction cache
│   │   ├── useGlossary.ts            # Vendor glossary
│   │   ├── useTranscription.ts       # AI transcription state
│   │   ├── usePendingSyncCount.ts    # Count unsync'd records
│   │   ├── useHealthPoller.ts        # Periodic API health checks
│   │   ├── useLanguage.ts            # i18n language state
│   │   ├── useTheme.ts               # Dark/light theme state
│   │   ├── useDiffEngine.ts          # Diff old vs new expense data
│   │   ├── useLogger.ts              # Client-side logging
│   │   └── __tests__/                # Hook unit tests
│   │
│   ├── contexts/                     # React context providers
│   │   ├── AuthContext.tsx           # User auth state + methods
│   │   ├── ClientConfigContext.tsx   # Runtime config from server
│   │   └── ThemeContext.tsx          # Dark/light theme
│   │
│   ├── services/                     # Business logic (non-React)
│   │   ├── apiClient.ts              # HTTP wrapper, JWT attachment, error handling
│   │   ├── authService.ts            # PIN login, logout
│   │   ├── syncService.ts            # Expense + correction sync orchestration
│   │   ├── aiService.ts              # Call /api/ai/process endpoint
│   │   └── logger.ts                 # Structured logging
│   │
│   ├── db/                           # Dexie.js IndexedDB
│   │   ├── database.ts               # Dexie schema + migrations
│   │   ├── types.ts                  # TypeScript types for local models
│   │   ├── expenses.ts               # Expense CRUD + queries
│   │   ├── corrections.ts            # Correction CRUD
│   │   ├── glossary.ts               # Glossary CRUD
│   │   ├── status-machine.ts         # State machine for expense statuses
│   │   ├── uuid.ts                   # Device UUID generation
│   │   ├── purge.ts                  # Auto-purge synced expenses
│   │   └── __tests__/                # DB unit tests
│   │
│   ├── utils/                        # Utilities
│   │   ├── mimeDetection.ts          # Detect audio MIME type
│   │   ├── imageCompression.ts       # JPEG compress + HEIC convert
│   │   ├── diffEngine.ts             # Compute field-level diffs
│   │   ├── formatCurrency.ts         # Format currency with locale
│   │   └── __tests__/                # Utils tests
│   │
│   ├── i18n/                         # Translations
│   │   ├── index.ts                  # i18next initialization
│   │   ├── ar.json                   # Arabic translations
│   │   └── en.json                   # English translations
│   │
│   ├── admin/                        # Admin dashboard (lazy-loaded)
│   │   ├── AdminApp.tsx              # Admin router + layout
│   │   ├── AdminLayout.tsx           # Sidebar + main content
│   │   ├── AdminSidebar.tsx          # Navigation menu
│   │   ├── AdminProtectedRoute.tsx   # Admin auth guard
│   │   │
│   │   ├── pages/                    # Admin pages (12 total)
│   │   │   ├── DashboardPage.tsx     # Overview stats
│   │   │   ├── AdminLoginPage.tsx    # Admin PIN + password
│   │   │   ├── employees/
│   │   │   │   ├── EmployeeListPage.tsx
│   │   │   │   └── EmployeeDetailPage.tsx
│   │   │   ├── expenses/
│   │   │   │   ├── ExpenseListPage.tsx
│   │   │   │   └── ExpenseDetailPage.tsx
│   │   │   ├── config/
│   │   │   │   └── ConfigPage.tsx    # Runtime config editor
│   │   │   ├── usage/
│   │   │   │   └── UsageDashboardPage.tsx
│   │   │   ├── glossary/
│   │   │   │   └── GlossaryPage.tsx
│   │   │   ├── corrections/
│   │   │   │   └── CorrectionsPage.tsx
│   │   │   ├── security/
│   │   │   │   └── SecurityPage.tsx
│   │   │   └── system/
│   │   │       └── SystemPage.tsx
│   │   │
│   │   ├── components/               # Admin UI components
│   │   │   ├── AdminTable.tsx        # Data table with sorting/filtering
│   │   │   ├── AdminCard.tsx         # Stat card component
│   │   │   ├── AdminBadge.tsx        # Status badge
│   │   │   ├── AdminModal.tsx        # Dialog wrapper
│   │   │   ├── AdminConfirmDialog.tsx # Confirmation dialog
│   │   │   └── AdminPageHeader.tsx   # Page title + actions
│   │   │
│   │   ├── contexts/                 # Admin-specific context
│   │   │   └── AdminAuthContext.tsx  # Separate admin auth state
│   │   │
│   │   ├── services/
│   │   │   └── adminApiClient.ts     # Admin API HTTP wrapper
│   │   │
│   │   └── i18n/
│   │       ├── admin-ar.json         # Arabic admin translations
│   │       └── admin-en.json         # English admin translations
│   │
│   └── __tests__/
│       └── ...                       # Integration tests
│
├── public/                           # Static assets
│   ├── manifest.json                 # PWA manifest
│   └── icons/                        # App icons (192px, 512px, etc.)
│
├── docker-compose.yml                # Orchestration (API + DB)
├── Dockerfile                        # API container
├── vite.config.ts                    # Vite + PWA plugin config
├── tsconfig.json                     # TypeScript configuration
├── tailwind.config.ts                # Tailwind CSS config (logical props)
├── package.json                      # Frontend dependencies
├── .env                              # Environment variables
├── .env.example                      # Example env file
├── CLAUDE.md                         # Project constitution
├── DOCUMENTATION.md                  # This file
└── README.md                         # Quick start
```

---

## Database Schema

### 8 Tables (with migrations)

#### 1. **employees** (Migration 001)
Stores user accounts.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | User ID |
| `pin_hash` | VARCHAR(255) | NOT NULL | bcrypt hashed 4-digit PIN |
| `name` | VARCHAR(100) | NOT NULL | Display name |
| `is_active` | BOOLEAN | DEFAULT true | Soft delete flag |
| `is_admin` | BOOLEAN | DEFAULT false | Admin role flag |
| `admin_password_hash` | VARCHAR(255) | NULLABLE | bcrypt hash for admin login |
| `created_at` | TIMESTAMP | NOT NULL | Record creation |
| `updated_at` | TIMESTAMP | NOT NULL | Last update |

**Indexes**: (id), (pin_hash), (is_admin)

---

#### 2. **expenses** (Migration 001)
Stores expense records with stateful tracking.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Expense ID |
| `device_uuid` | UUID | UNIQUE NOT NULL | Client device identifier (idempotency) |
| `employee_id` | INT | FK→employees | Submitter |
| `amount` | NUMERIC(10,2) | NOT NULL | Expense amount |
| `currency` | VARCHAR(3) | DEFAULT 'EGP' | ISO 4217 code |
| `vendor` | VARCHAR(255) | NULLABLE | Merchant name |
| `category` | VARCHAR(100) | NULLABLE | Expense category |
| `project` | VARCHAR(100) | NULLABLE | Project/cost center |
| `notes` | TEXT | NULLABLE | Additional notes |
| `audio_path` | VARCHAR(500) | NULLABLE | S3 path to audio file |
| `image_path` | VARCHAR(500) | NULLABLE | S3 path to receipt photo |
| `raw_transcription` | TEXT | NULLABLE | Raw speech-to-text output |
| `status` | ENUM | DEFAULT 'pending' | pending\|processing\|completed\|failed |
| `created_at` | TIMESTAMP | NOT NULL | Recording time |
| `updated_at` | TIMESTAMP | NOT NULL | Last update |

**Indexes**:
- `(employee_id)`
- `(status)`
- `(created_at)`
- `(employee_id, status)` — for user dashboards
- `(employee_id, created_at)` — for time-based queries

**Relationships**:
- FK `employee_id` → `employees.id` (RESTRICT delete)
- Reverse: `expenses` list on Employee model

---

#### 3. **corrections** (Migration 001)
Logs user corrections for AI prompt improvement.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Correction ID |
| `expense_id` | INT | FK→expenses | Which expense was corrected |
| `employee_id` | INT | FK→employees | Who corrected it |
| `field_name` | VARCHAR(100) | NOT NULL | vendor\|category\|amount\|notes |
| `original_value` | TEXT | NULLABLE | AI-generated value |
| `corrected_value` | TEXT | NULLABLE | User-entered value |
| `created_at` | TIMESTAMP | NOT NULL | Correction time |

**Indexes**:
- `(expense_id)` — query corrections for one expense
- `(field_name)` — analyze patterns by field
- `(employee_id)` — per-user correction history

---

#### 4. **entity_glossary** (Migration 001)
Canonical vendor/product names + aliases for vendor disambiguation.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Glossary entry ID |
| `field_name` | VARCHAR(100) | NOT NULL | vendor\|category |
| `canonical_value` | VARCHAR(255) | NOT NULL | Canonical name (e.g., "Carrefour") |
| `aliases` | JSONB | NULLABLE | ["Carrefure", "Carefour"] (misspellings, alt names) |
| `usage_count` | INT | DEFAULT 0 | How often used (analytics) |
| `created_at` | TIMESTAMP | NOT NULL | Entry creation |
| `updated_at` | TIMESTAMP | NOT NULL | Last update |

**Indexes**:
- `(field_name, canonical_value)` — lookup by category + name
- `(usage_count DESC)` — popular vendors

**Admin-managed**: Admins can add aliases, merge entries, or mark deprecated.

---

#### 5. **rate_limit_attempts** (Migration 001)
IP-based login rate limiting (temporary, 15-min reset).

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Log ID |
| `ip_address` | VARCHAR(45) | NOT NULL | IPv4 or IPv6 |
| `attempt_count` | INT | DEFAULT 1 | Failed attempts |
| `last_attempt_at` | TIMESTAMP | NOT NULL | Time of last attempt |
| `locked_until` | TIMESTAMP | NULLABLE | Lockout expires |
| `created_at` | TIMESTAMP | NOT NULL | Record creation |

**Cleanup**: Cron job removes entries older than 24h.

---

#### 6. **ai_usage_log** (Migration 002)
Per-user token consumption for cost tracking.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Log ID |
| `employee_id` | INT | FK→employees | Which user |
| `api_call_type` | VARCHAR(50) | NOT NULL | 'transcribe'\|'extract' |
| `model_name` | VARCHAR(100) | NOT NULL | 'gpt-4o-mini-transcribe' or 'gpt-4o-mini' |
| `input_tokens` | INT | NOT NULL | Tokens used for input |
| `output_tokens` | INT | NOT NULL | Tokens generated |
| `total_tokens` | INT | NOT NULL | Sum of input + output |
| `estimated_cost_usd` | NUMERIC(10,6) | NOT NULL | Cost in USD |
| `created_at` | TIMESTAMP | NOT NULL | Call time |

**Indexes**:
- `(employee_id, created_at)` — per-user usage over time
- `(created_at)` — daily/monthly cost rollups

**Purpose**: Analytics dashboard, cost allocation, abuse detection.

---

#### 7. **app_config** (Migration 005)
Runtime configuration (key-value pairs, admin-editable).

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Config ID |
| `key` | VARCHAR(255) | UNIQUE NOT NULL | e.g., `ai.allowed_categories` |
| `value` | TEXT | NOT NULL | JSON string (stored) |
| `category` | VARCHAR(100) | NOT NULL | 'ai'\|'feature'\|'frontend' |
| `description` | TEXT | NULLABLE | Admin-facing description |
| `created_at` | TIMESTAMP | NOT NULL | When added |
| `updated_at` | TIMESTAMP | NOT NULL | Last change |

**Example Rows**:
```
key: "ai.allowed_categories"
value: '["Accommodation", "Transport", "Meals", "Utilities", "Other"]'
category: "ai"

key: "feature.camera_capture_enabled"
value: "true"
category: "feature"

key: "frontend.max_recording_duration_seconds"
value: "120"
category: "frontend"
```

**Fetched by**: Frontend via `GET /api/config/client`

---

#### 8. **admin_audit_log** (Migration 005)
Admin action audit trail for security/compliance.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | INT | PK, auto | Log ID |
| `admin_id` | INT | FK→employees | Which admin performed action |
| `action` | VARCHAR(100) | NOT NULL | 'create_employee', 'delete_glossary', 'update_config', etc. |
| `resource_type` | VARCHAR(100) | NOT NULL | 'employee', 'config', 'glossary', etc. |
| `resource_id` | VARCHAR(255) | NULLABLE | ID of affected resource |
| `before_value` | JSONB | NULLABLE | State before change |
| `after_value` | JSONB | NULLABLE | State after change |
| `ip_address` | VARCHAR(45) | NULLABLE | Admin's IP |
| `user_agent` | TEXT | NULLABLE | Browser info |
| `created_at` | TIMESTAMP | NOT NULL | Action time |

**Indexes**:
- `(admin_id, created_at)` — per-admin audit trail
- `(resource_type, resource_id)` — changes to specific resource
- `(created_at DESC)` — recent actions

---

### Database Diagram (Simplified)

```
employees (1) ──── (M) expenses
    │
    ├──── (M) corrections
    ├──── (M) ai_usage_log
    └──── (M) admin_audit_log

expenses (1) ──── (M) corrections

rate_limit_attempts (standalone)
entity_glossary (standalone)
app_config (singleton-ish)
```

---

## Frontend Guide

### Tech Stack
- **React 18** (functional, hooks-only)
- **Vite 6** (dev server, bundling)
- **TypeScript** (strict mode)
- **Tailwind CSS 4** (logical properties, CSS-first)
- **react-i18next** (bilingual: AR + EN)
- **Dexie.js v4** (IndexedDB)
- **React Router 6** (SPA navigation)

### Key Patterns

#### 1. **Context Providers** (src/contexts/)

**AuthContext** — User login state, JWT, logout
```typescript
{
  user: Employee | null;
  isLoading: boolean;
  isAdmin: boolean;
  login(pin: string): Promise<void>;
  logout(): void;
}
```

**ClientConfigContext** — Runtime config from server
```typescript
{
  ai: { allowed_categories: string[] };
  feature: { camera_capture_enabled: boolean };
  frontend: { max_recording_duration_seconds: number };
}
```

**ThemeContext** — Dark/light mode
```typescript
{
  isDark: boolean;
  toggle(): void;
}
```

#### 2. **Hooks** (src/hooks/)

All hooks follow React conventions:

**`useVoiceRecorder()`**
```typescript
{
  state: 'idle' | 'recording' | 'review';
  permission: 'prompt' | 'granted' | 'denied';
  duration: number;              // seconds elapsed
  audioBlob: Blob | null;
  audioMimeType: string | null;
  isPlaying: boolean;
  audioLevels: number[];         // 7-bar frequency visualization
  maxDurationReached: boolean;   // true when 2-min max hit
  error: string | null;          // i18n key
  requestPermission(): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): void;
  reRecord(): void;
  continueRecording(): Promise<void>;  // append new segment after max
  togglePlayback(): void;
  onPointerDown(e: PointerEvent): void;
  onPointerUp(): void;
  onPointerCancel(): void;
}
```
Continue recording: when `maxDurationReached` is true, calling `continueRecording()` saves the current blob and starts a new recording segment. Segments are concatenated into a single blob on stop.

**`useExpenses()`** — Dexie live query
```typescript
{
  expenses: LocalExpense[];
  isLoading: boolean;
  add(expense: LocalExpense): Promise<void>;
  update(uuid: string, patch: Partial<LocalExpense>): Promise<void>;
  delete(uuid: string): Promise<void>;
}
```

**`useSyncService()`** — Offline sync orchestration
```typescript
{
  isSyncing: boolean;
  syncProgress: number; // 0-100
  pendingCount: number;
  lastSyncTime: Date | null;
  sync(): Promise<void>;
  error: Error | null;
}
```

#### 3. **Services** (src/services/)

Non-React business logic, composed in hooks/components.

**`apiClient`** — HTTP wrapper
```typescript
apiClient.post('/expenses', expenseData, {
  // Automatically attaches JWT from localStorage
  // Retries on 5xx (exponential backoff)
  // Throws structured errors
});
```

**`syncService`** — Orchestrates offline→online sync
```typescript
const sync = new SyncService(apiClient, db);
await sync.syncExpenses(); // POST local to server
await sync.syncCorrections(); // POST corrections
await sync.fetchGlossary(); // GET latest glossary
```

#### 4. **Dexie Database** (src/db/)

Three tables (IndexedDB, client-side):

**expenses** table
```typescript
{
  device_uuid: string; // Primary key
  employee_id: number;
  amount: number;
  currency: 'EGP';
  vendor: string | null;
  category: string | null;
  notes: string | null;
  audio_path: string | null;
  image_path: string | null;
  status: 'draft' | 'pending' | 'synced' | 'failed';
  raw_transcription: string | null;
  created_at: Date;
  synced_at: Date | null;
  backoff_until: Date | null; // Retry backoff
  paid_with_personal_funds: boolean;
  ai_filled: boolean; // Was populated by AI
}
```

**corrections** table
```typescript
{
  id: number; // Primary key
  expense_device_uuid: string; // FK
  field_name: 'vendor' | 'category' | 'amount' | 'notes';
  original_value: string | null;
  corrected_value: string | null;
  is_synced: boolean;
  created_at: Date;
}
```

**entityGlossary** table
```typescript
{
  id: number; // Primary key
  field_name: 'vendor' | 'category';
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  created_at: Date;
}
```

### Pages

| Page | Route | Purpose |
|------|-------|---------|
| **LoginPage** | `/login` | PIN entry (4 digits) |
| **HomePage** | `/` | Dashboard: recent expenses, quick stats |
| **RecordPage** | `/record` | Voice recording UI with audio levels |
| **ReviewPage** | `/review` | AI pre-fill form with sticky back header → `/expenses`, edit fields, save |
| **ExpensesPage** | `/expenses` | List all local expenses (searchable, filterable) |
| **SettingsPage** | `/settings` | Language, theme, account info, logout |

### Component Hierarchy

```
App
├── ClientConfigProvider
├── ThemeProvider
└── AuthProvider
    ├── LoginPage (if !authenticated)
    └── BaseLayout
        ├── Header (with LanguageSwitcher)
        ├── Routes
        │   ├── HomePage
        │   ├── RecordPage (with AudioLevelIndicator, CameraCapture)
        │   ├── ReviewPage (with ReviewForm — sticky back header → /expenses)
        │   ├── ExpensesPage
        │   └── SettingsPage
        └── BottomNav (5 icons)
```

### i18n (Translations)

Files: `src/i18n/ar.json` (Arabic) + `en.json` (English)

**Usage**:
```typescript
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t } = useTranslation();
  return <button>{t('button.submit')}</button>;
}
```

**Key Rules**:
- All UI text via `t()` — no hardcoded strings
- Arabic numerals MUST be Western (0-9), never Arabic-Indic (٠-٩)
- Configure: `numberingSystem: 'latn'` in init
- RTL is default (language: 'ar'), switch via localStorage `pillars-lang`

### Styling with Tailwind CSS 4

**Logical Properties** (critical for RTL/LTR):
- `ps-4` → padding-start (right in RTL, left in LTR)
- `pe-4` → padding-end
- `ms-auto` → margin-start
- `text-start`, `text-end` → text alignment

**Never use**:
- `pl-*`, `pr-*` (physical left/right — breaks RTL)
- `float-left`, `float-right`

**Dark mode**: Via class `dark` on `<html>` (toggled by ThemeContext).

### Offline First Workflow

1. **User records expense** → stored in `expenses` table (IndexedDB)
2. **User edits** → updates Dexie
3. **User hits "Save"** → marked as `status: pending` in Dexie
4. **Sync service runs** (on interval or manual):
   - Check if online (`navigator.onLine`)
   - POST unsync'd expenses to `/api/expenses`
   - If success → mark `status: synced`, `synced_at: now`
   - If fail → retry with exponential backoff, `backoff_until: future`
5. **Corrections logged** → stored in `corrections` table
6. **Glossary synced** → fetch `/api/glossary/sync`, merge into local DB

### Navigation Flow

- **ReviewPage** has a sticky top header with a back arrow → navigates to `/expenses`
- **ReviewPage confirm** — new drafts (status `draft`) navigate to `/record`; edits (status `pending_sync`/`synced`/`error`) navigate to `/expenses`
- **ReviewPage cancel** — uses `navigate(-1)` (browser back)
- **ExpensesPage** cards → tap navigates to `/review?expense=<uuid>`
- **HomePage** recent expenses → tap navigates to `/review?expense=<uuid>`
- **HomePage** "Record" button → `/record`; "View All" → `/expenses`

---

## Backend Guide

### Tech Stack
- **FastAPI 0.130+** (async, ASGI)
- **SQLAlchemy 2.0+** (ORM, Mapped[], mapped_column())
- **PostgreSQL 16** (production DB)
- **Alembic** (schema migrations)
- **Pydantic V2** (request/response validation)
- **OpenAI SDK** (gpt-4o-mini)
- **ffmpeg** (audio normalization, 16kHz WAV)
- **slowapi** (rate limiting)
- **structlog** (JSON logging)

### Architecture

#### Layered Design (Strict Import Rules)

```
┌─────────────────┐
│  HTTP Routers   │ ← endpoint handlers, parse requests
├─────────────────┤
│   Services      │ ← business logic, calls repositories + OpenAI
├─────────────────┤
│  Repositories   │ ← data queries/mutations
├─────────────────┤
│     Models      │ ← SQLAlchemy ORM definitions
├─────────────────┤
│  PostgreSQL DB  │ ← persistent storage
└─────────────────┘
```

**Import Rules**:
- ✅ Routers import Services + Schemas
- ✅ Services import Repositories + Models
- ✅ Repositories import Models + Session
- ❌ NO reverse imports (repo ↛ router, service ↛ repo)

#### Main.py (App Factory)

```python
def create_app() -> FastAPI:
    # Setup logging, database, CORS
    # Include routers:
    app.include_router(health.router)     # /health
    app.include_router(auth.router)       # /auth/*
    app.include_router(audio.router)      # /api/audio/*
    app.include_router(ai.router)         # /api/ai/*
    app.include_router(expenses.router)   # /api/expenses/*
    app.include_router(corrections.router) # /api/corrections/*
    app.include_router(glossary.router)   # /api/glossary/*
    app.include_router(config_public.router) # /api/config/*
    app.include_router(admin_router)      # /admin/*
    return app
```

#### Database Layer (database.py)

```python
engine = create_engine(
    settings.database_url,
    poolclass=QueuePool,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    echo=settings.is_production == False,
)

SessionLocal = sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session
```

### Services (Business Logic)

#### AIService (app/services/ai_service.py)

Handles OpenAI API calls + token tracking.

```python
class AIService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.openai_client = OpenAI(api_key=settings.openai_api_key)

    async def transcribe_audio(
        self,
        audio_path: str,
        employee_id: int,
    ) -> str:
        """Call gpt-4o-mini-transcribe on 16kHz WAV."""
        # 1. Read audio file
        # 2. Call OpenAI transcribe endpoint
        # 3. Track tokens in ai_usage_log
        # 4. Return transcription

    async def extract_expense(
        self,
        transcription: str,
        glossary: dict,
        past_corrections: list,
        employee_id: int,
    ) -> ExpenseExtractResponse:
        """Call gpt-4o-mini with system prompt for structured extraction."""
        # 1. Build system prompt from templates (app/prompts.py)
        # 2. Include glossary for vendor disambiguation
        # 3. Include past corrections as examples
        # 4. Call gpt-4o-mini
        # 5. Track tokens
        # 6. Return structured expense data
```

#### AudioService (app/services/audio.py)

Normalizes audio to 16kHz mono WAV using ffmpeg.

```python
class AudioService:
    async def normalize(
        self,
        audio_file: UploadFile,
        employee_id: int,
    ) -> bytes:
        """Convert any audio to 16kHz mono WAV."""
        # 1. Save temp file
        # 2. Call ffmpeg via asyncio.create_subprocess_exec
        # 3. ffmpeg -i input -ar 16000 -ac 1 output.wav
        # 4. Cleanup
        # 5. Return normalized bytes
```

#### ExpenseService (app/services/expense_service.py)

Expense CRUD + sync conflict resolution.

```python
class ExpenseService:
    async def create(
        self,
        expense: ExpenseCreateRequest,
        employee_id: int,
        session: AsyncSession,
    ) -> ExpenseResponse:
        """Create expense in DB."""
        expense_model = Expense(
            device_uuid=expense.device_uuid,
            employee_id=employee_id,
            amount=expense.amount,
            vendor=expense.vendor,
            # ...
        )
        session.add(expense_model)
        await session.commit()
        return ExpenseResponse.from_orm(expense_model)

    async def sync_from_client(
        self,
        expenses: list[ExpenseCreateRequest],
        employee_id: int,
        session: AsyncSession,
    ) -> SyncResponse:
        """Sync batch of expenses from offline client."""
        # 1. For each expense:
        #   - Check if device_uuid exists (idempotency)
        #   - If exists & same data: skip (already synced)
        #   - If exists & different: conflict! (use client timestamp)
        # 2. Insert new, update conflicts
        # 3. Return sync result (created, updated, conflicts)
```

#### CorrectionService (app/services/correction_service.py)

Process user corrections for AI improvement.

```python
class CorrectionService:
    async def batch_sync(
        self,
        corrections: list[CorrectionCreateRequest],
        employee_id: int,
        session: AsyncSession,
    ) -> BatchSyncResponse:
        """Sync corrections batch, log patterns."""
        # 1. Insert corrections into DB
        # 2. Trigger async job: analyze patterns
        # 3. Return sync result
```

#### ConfigService (app/services/config_service.py)

Runtime configuration management.

```python
class ConfigService:
    async def get_client_config(
        self,
        session: AsyncSession,
    ) -> ClientConfigResponse:
        """Fetch config visible to frontend."""
        # Query app_config table
        # Return JSON structure:
        return {
            "ai": {"allowed_categories": [...]},
            "feature": {"camera_capture_enabled": true},
            "frontend": {"max_recording_duration_seconds": 120},
        }

    async def update_config(
        self,
        updates: dict,
        admin_id: int,
        session: AsyncSession,
    ) -> None:
        """Update config (admin-only), audit log."""
        # 1. Validate keys exist
        # 2. Update app_config rows
        # 3. Log to admin_audit_log
```

### Routers (HTTP Endpoints)

#### Health Router (app/routers/health.py)

```
GET /health → HealthResponse
```

Returns system status:
- DB connection alive?
- ffmpeg available?
- Version + timestamp

#### Auth Router (app/routers/auth.py)

```
POST /auth/login
  ├─ body: { pin: string }
  └─ response: { access_token, user: Employee }

GET /auth/verify
  ├─ headers: Authorization: Bearer <token>
  └─ response: { user: Employee }
```

#### Audio Router (app/routers/audio.py)

```
POST /api/audio/normalize
  ├─ body: FormData(file: audio)
  ├─ rate limit: 5 per minute per user
  └─ response: { normalized_audio_base64 }
```

#### AI Router (app/routers/ai.py)

```
POST /api/ai/transcribe
  ├─ body: FormData(audio_file, transcription_hint?)
  ├─ rate limit: 2 per minute per user
  └─ response: { transcription: string }

POST /api/ai/extract
  ├─ body: { transcription, glossary, past_corrections }
  ├─ rate limit: 2 per minute per user
  └─ response: { expense: ExpenseExtractResponse }

POST /api/ai/process
  ├─ body: FormData(audio_file, transcription_hint?)
  ├─ combines: normalize → transcribe → extract
  └─ response: { expense: ExpenseExtractResponse }
```

#### Expenses Router (app/routers/expenses.py)

```
POST /api/expenses
  ├─ body: ExpenseCreateRequest
  └─ response: ExpenseResponse

PUT /api/expenses/{device_uuid}
  ├─ body: ExpenseUpdateRequest
  └─ response: ExpenseResponse

GET /api/expenses?status=pending&limit=50
  ├─ query: status, limit, offset
  └─ response: ExpenseListResponse
```

#### Admin Routers (app/routers/admin/)

Protected by admin JWT. Separate auth with `POST /admin/auth/login` (PIN + password).

```
GET /admin/employees
POST /admin/employees
PATCH /admin/employees/{id}

GET /admin/config
PUT /admin/config

GET /admin/usage/daily
GET /admin/usage/monthly
GET /admin/usage/by-employee

GET /admin/expenses?filters...
GET /admin/expenses/{id}

CRUD /admin/glossary

GET /admin/corrections?field_name=vendor
GET /admin/security/rate-limits
GET /admin/security/audit-log

GET /admin/system/health
GET /admin/system/stats
```

### Models (SQLAlchemy ORM)

All models inherit `Base` + `TimestampMixin`:

```python
class Base(DeclarativeBase):
    pass

class TimestampMixin:
    created_at = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at = mapped_column(DateTime(timezone=True), onupdate=func.now())
```

**Example**: Employee model
```python
class Employee(Base, TimestampMixin):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True)
    pin_hash: Mapped[str]
    name: Mapped[str]
    is_admin: Mapped[bool] = mapped_column(server_default="false")

    expenses: Mapped[list["Expense"]] = relationship(back_populates="employee")
```

### Prompts (app/prompts.py)

AI system prompts extracted and consolidated:

```python
EXPENSE_EXTRACTION_SYSTEM_PROMPT = """
You are an AI assistant helping process expense reports from field workers in Egypt.
...
Extract the following fields:
- vendor: merchant/vendor name
- amount: numerical amount in EGP
- category: one of [categories from config]
- notes: any extra details
...
"""

TRANSCRIPTION_HINT = """
You are transcribing Arabic speech recorded by field workers.
Use Western numerals (0-9) in all cases.
Common words: [glossary aliases]
"""
```

---

## API Reference

### Public Endpoints

#### GET /health
**No auth required**

Returns system health status.

**Response** (200):
```json
{
  "status": "healthy",
  "database": "connected",
  "ffmpeg": {
    "status": "available",
    "version": "ffmpeg version 7.1.3..."
  },
  "version": "0.1.0",
  "timestamp": "2026-04-14T17:30:09.398904+00:00"
}
```

---

### Auth Endpoints

#### POST /auth/login
**No JWT required**

Employee login with PIN.

**Request**:
```json
{
  "pin": "1234"
}
```

**Response** (200):
```json
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800,
  "user": {
    "id": 1,
    "name": "Ahmed",
    "is_admin": false
  }
}
```

**Errors**:
- 400: Invalid PIN format
- 401: PIN not found
- 429: Too many attempts (rate limited)

---

#### GET /auth/verify
**JWT required**

Validate current token.

**Response** (200):
```json
{
  "user": {
    "id": 1,
    "name": "Ahmed",
    "is_admin": false
  }
}
```

**Errors**:
- 401: Invalid/expired token

---

### Protected Endpoints (JWT Required)

#### POST /api/audio/normalize
**JWT required**

Normalize audio to 16kHz mono WAV.

**Request**:
```
Content-Type: multipart/form-data
file: <binary audio>
```

**Response** (200):
```json
{
  "audio_base64": "SUQzBAAAAAAAI1NT...",
  "format": "audio/wav",
  "duration_seconds": 45
}
```

**Errors**:
- 400: Invalid audio format
- 413: File too large (>25MB)
- 429: Rate limited (5 per minute)

---

#### POST /api/ai/process
**JWT required**

Full pipeline: normalize → transcribe → extract.

**Request**:
```
Content-Type: multipart/form-data
audio_file: <binary audio>
transcription_hint?: "common Arabic words..."
```

**Response** (200):
```json
{
  "expense": {
    "vendor": "Carrefour",
    "amount": 150,
    "currency": "EGP",
    "category": "Groceries",
    "notes": null,
    "raw_transcription": "...raw Arabic text..."
  },
  "usage": {
    "transcription_tokens": 250,
    "extraction_tokens": 300,
    "total_cost_usd": 0.0015
  }
}
```

**Errors**:
- 400: Invalid audio
- 429: Rate limited (2 per minute)
- 503: OpenAI error

---

#### POST /api/expenses
**JWT required**

Create/sync expense record.

**Request**:
```json
{
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "amount": 150.50,
  "vendor": "Carrefour",
  "category": "Groceries",
  "currency": "EGP",
  "audio_path": "s3://bucket/audio_123.wav",
  "image_path": "s3://bucket/image_123.jpg",
  "notes": null
}
```

**Response** (201):
```json
{
  "id": 42,
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "amount": 150.50,
  "vendor": "Carrefour",
  "category": "Groceries",
  "status": "completed",
  "created_at": "2026-04-14T17:30:09Z",
  "updated_at": "2026-04-14T17:30:09Z"
}
```

**Idempotency**: If `device_uuid` exists:
- Same data → 200 OK (cached response)
- Different data → 409 Conflict (must retry or resolve)

---

#### PUT /api/expenses/{device_uuid}
**JWT required**

Update expense (before sync).

**Request**:
```json
{
  "vendor": "Carrefour - Updated",
  "category": "Groceries"
}
```

**Response** (200): Updated Expense object.

---

#### POST /api/corrections/batch
**JWT required**

Sync user corrections for AI improvement.

**Request**:
```json
{
  "corrections": [
    {
      "expense_device_uuid": "550e8400-e29b-41d4-a716-446655440000",
      "field_name": "vendor",
      "original_value": "Carrefure",
      "corrected_value": "Carrefour"
    }
  ]
}
```

**Response** (200):
```json
{
  "synced_count": 1,
  "failed_count": 0,
  "errors": []
}
```

---

#### POST /api/glossary/sync
**JWT required**

Fetch latest glossary for vendor disambiguation.

**Request**:
```json
{
  "last_sync": "2026-04-14T17:00:00Z"
}
```

**Response** (200):
```json
{
  "entries": [
    {
      "field_name": "vendor",
      "canonical_value": "Carrefour",
      "aliases": ["Carrefure", "Carefour"],
      "usage_count": 1200
    }
  ],
  "synced_at": "2026-04-14T17:30:09Z"
}
```

---

#### GET /api/config/client
**JWT required**

Fetch runtime config visible to frontend.

**Response** (200):
```json
{
  "ai": {
    "allowed_categories": ["Accommodation", "Transport", "Meals"],
    "transcription_hint": "Arabic transcription hint..."
  },
  "feature": {
    "camera_capture_enabled": true,
    "own_money_toggle_enabled": true,
    "status_labels_default": false
  },
  "frontend": {
    "max_recording_duration_seconds": 120,
    "sync_max_retries": 10,
    "auto_purge_days": 30
  }
}
```

---

### Admin Endpoints

All admin endpoints require **admin JWT** (4-hour expiry).

#### POST /admin/auth/login
**No auth required**

Admin login with PIN + password.

**Request**:
```json
{
  "pin": "1234",
  "password": "admin_secret"
}
```

**Response** (200):
```json
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 14400
}
```

---

#### GET /admin/employees
**Admin JWT required**

List all employees.

**Query Params**:
- `limit`: 50 (default)
- `offset`: 0
- `is_admin`: true/false (filter)

**Response** (200):
```json
{
  "employees": [
    {
      "id": 1,
      "name": "Ahmed",
      "is_active": true,
      "is_admin": false,
      "created_at": "2026-04-01T10:00:00Z"
    }
  ],
  "total": 25
}
```

---

#### POST /admin/employees
**Admin JWT required**

Create new employee.

**Request**:
```json
{
  "pin": "5678",
  "name": "Fatima"
}
```

**Response** (201): Employee object.

**Errors**:
- 409: PIN already exists

---

#### PATCH /admin/employees/{id}
**Admin JWT required**

Update employee (name, is_active, is_admin, admin_password).

**Request**:
```json
{
  "name": "Fatima Ahmed",
  "is_active": true,
  "admin_password": "new_password"
}
```

**Response** (200): Updated Employee object.

---

#### GET /admin/config
**Admin JWT required**

Fetch all runtime configuration.

**Response** (200):
```json
{
  "config": [
    {
      "key": "ai.allowed_categories",
      "value": "[\"Accommodation\", \"Transport\"]",
      "category": "ai",
      "description": "Categories shown in ReviewForm"
    }
  ]
}
```

---

#### PUT /admin/config
**Admin JWT required**

Update runtime configuration.

**Request**:
```json
{
  "updates": {
    "ai.allowed_categories": "[\"Accommodation\", \"Transport\", \"Meals\"]",
    "feature.camera_capture_enabled": "false"
  }
}
```

**Response** (200):
```json
{
  "updated_count": 2
}
```

**Side Effects**: Logged to `admin_audit_log`. Frontend polls `/api/config/client` for changes.

---

#### GET /admin/usage/daily
**Admin JWT required**

Daily AI token usage (aggregated).

**Query Params**:
- `date`: YYYY-MM-DD (default: today)

**Response** (200):
```json
{
  "date": "2026-04-14",
  "total_tokens": 15000,
  "total_cost_usd": 0.045,
  "by_model": {
    "gpt-4o-mini-transcribe": { "tokens": 8000, "cost": 0.0024 },
    "gpt-4o-mini": { "tokens": 7000, "cost": 0.0026 }
  },
  "by_employee": [
    { "employee_name": "Ahmed", "tokens": 5000, "cost": 0.015 }
  ]
}
```

---

#### GET /admin/usage/by-employee
**Admin JWT required**

Per-employee usage (monthly or all-time).

**Query Params**:
- `period`: "monthly" | "all-time" (default)
- `month`: YYYY-MM (if period=monthly)

**Response** (200):
```json
{
  "employees": [
    {
      "id": 1,
      "name": "Ahmed",
      "total_tokens": 8000,
      "total_cost_usd": 0.024,
      "call_count": 120
    }
  ]
}
```

---

#### GET /admin/expenses
**Admin JWT required**

Browse all expenses (searchable, filterable).

**Query Params**:
- `employee_id`: number
- `status`: pending | processing | completed | failed
- `vendor`: string (partial match)
- `date_from`: ISO date
- `date_to`: ISO date
- `limit`: 50
- `offset`: 0

**Response** (200):
```json
{
  "expenses": [
    {
      "id": 42,
      "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
      "employee_id": 1,
      "employee_name": "Ahmed",
      "amount": 150.50,
      "vendor": "Carrefour",
      "status": "completed",
      "created_at": "2026-04-14T17:30:09Z"
    }
  ],
  "total": 1200
}
```

---

#### CRUD /admin/glossary
**Admin JWT required**

Manage vendor/product canonical names.

**GET /admin/glossary**:
```json
{
  "entries": [
    {
      "id": 1,
      "field_name": "vendor",
      "canonical_value": "Carrefour",
      "aliases": ["Carrefure", "Carefour"],
      "usage_count": 1200
    }
  ]
}
```

**POST /admin/glossary** (create):
```json
{
  "field_name": "vendor",
  "canonical_value": "AUC Bookstore",
  "aliases": ["AUC"]
}
```

**PATCH /admin/glossary/{id}** (update):
```json
{
  "aliases": ["AUC", "American University"]
}
```

**DELETE /admin/glossary/{id}**: Remove entry (returns 204).

---

#### GET /admin/corrections
**Admin JWT required**

Analyze correction patterns (which fields users correct most).

**Query Params**:
- `field_name`: vendor | category | amount | notes
- `limit`: 50

**Response** (200):
```json
{
  "corrections": [
    {
      "field_name": "vendor",
      "correction_count": 450,
      "unique_users": 25,
      "top_patterns": [
        { "original": "Carrefure", "corrected": "Carrefour", "count": 120 }
      ]
    }
  ]
}
```

---

#### GET /admin/security/rate-limits
**Admin JWT required**

Current IP-based rate limit status.

**Response** (200):
```json
{
  "active_blocks": [
    {
      "ip_address": "192.168.1.100",
      "attempt_count": 5,
      "locked_until": "2026-04-14T18:00:00Z"
    }
  ]
}
```

---

#### DELETE /admin/security/rate-limits/{ip}
**Admin JWT required**

Unblock IP manually.

**Response** (204): No content.

---

#### GET /admin/security/audit-log
**Admin JWT required**

Admin action audit trail.

**Query Params**:
- `admin_id`: filter by admin
- `action`: filter by action type
- `resource_type`: filter by resource
- `limit`: 50

**Response** (200):
```json
{
  "logs": [
    {
      "id": 1,
      "admin_id": 2,
      "admin_name": "Manager",
      "action": "create_employee",
      "resource_type": "employee",
      "resource_id": "123",
      "before_value": null,
      "after_value": { "name": "Ahmed", "pin_hash": "..." },
      "ip_address": "203.0.113.45",
      "created_at": "2026-04-14T17:30:09Z"
    }
  ]
}
```

---

#### GET /admin/system/health
**Admin JWT required**

Detailed system health (DB connections, ffmpeg, OpenAI).

**Response** (200):
```json
{
  "status": "healthy",
  "database": {
    "connected": true,
    "active_connections": 3,
    "pool_size": 5
  },
  "ffmpeg": {
    "status": "available",
    "version": "ffmpeg version 7.1.3"
  },
  "openai": {
    "last_call": "2026-04-14T17:30:09Z",
    "error_rate_1h": 0.001
  }
}
```

---

#### GET /admin/system/stats
**Admin JWT required**

Aggregate system statistics.

**Response** (200):
```json
{
  "total_employees": 25,
  "total_expenses": 8500,
  "total_synced": 8200,
  "total_pending": 300,
  "last_sync_time": "2026-04-14T17:25:00Z",
  "uptime_seconds": 432000,
  "api_version": "0.1.0"
}
```

---

## Setup & Installation

### Prerequisites

- **Docker** 20.10+ (with Docker Compose)
- **Node.js** 18+ (for frontend development)
- **OpenAI API Key** (for AI features)
- **PostgreSQL** 16 (or via Docker)

### 1. Clone & Install

```bash
git clone <repo>
cd FET

# Frontend dependencies
npm install

# Backend dependencies (in Docker)
# Skip if using Docker
cd backend && pip install -r requirements.txt && cd ..
```

### 2. Environment Setup

Create `.env` file (copy from `.env.example`):

```bash
# Database
PILLARS_DATABASE_URL=postgresql+psycopg://pillars:dev_password@db:5432/pillars_dev

# Security
PILLARS_SECRET_KEY=your-secret-key-here-change-in-production
PILLARS_OPENAI_API_KEY=sk-...

# Server
PILLARS_APP_VERSION=0.1.0
PILLARS_ENVIRONMENT=development
PILLARS_LOG_LEVEL=INFO

# Optional
PILLARS_DB_POOL_SIZE=5
PILLARS_DB_MAX_OVERFLOW=15

# Docker Postgres
POSTGRES_DB=pillars_dev
POSTGRES_USER=pillars
POSTGRES_PASSWORD=dev_password
```

### 3. Start Services

```bash
# Start Docker containers (API + PostgreSQL)
docker compose up -d

# Verify containers are running
docker compose ps
```

### 4. Database Migrations

```bash
# Apply all pending migrations
docker compose exec api alembic upgrade head

# Verify migrations
docker compose exec api alembic history
```

### 5. Seed Initial Data

```bash
# Seed app_config with defaults
docker compose exec api python -m app.cli.seed_config

# Create admin user (optional)
docker compose exec api python -m app.cli.create_admin \
  --name "Admin User" \
  --pin 1234 \
  --password "admin_password"
```

### 6. Start Frontend Dev Server

```bash
npm run dev

# Accessible at http://localhost:5173
```

### 7. Verify Setup

```bash
# Check API health
curl http://localhost:8000/health

# Check frontend
open http://localhost:5173/login

# API docs (Swagger)
open http://localhost:8000/docs
```

---

## Development Workflow

### Running Locally

**Terminal 1 — Backend**:
```bash
docker compose up -d
docker compose logs -f api  # Follow logs
```

**Terminal 2 — Frontend**:
```bash
npm run dev
```

Both services auto-reload on file changes.

### Code Changes Requiring Docker Rebuild

If you modify `requirements.txt` or backend code that needs compilation:

```bash
docker compose up -d --build api
```

### Database Migrations

To create a new migration after changing models:

```bash
docker compose exec api alembic revision --autogenerate -m "description"
docker compose exec api alembic upgrade head
```

### Running Tests

**Backend tests**:
```bash
docker compose exec api pytest              # All tests
docker compose exec api pytest tests/unit/  # Unit only
docker compose exec api pytest -v           # Verbose
```

**Frontend tests**:
```bash
npm run test              # Jest/Vitest
npm run test -- --watch  # Watch mode
```

### Code Quality

**Backend**:
```bash
docker compose exec api black app/   # Format
docker compose exec api flake8 app/  # Lint
docker compose exec api mypy app/    # Type check
```

**Frontend**:
```bash
npx tsc --noEmit        # Type check
npx eslint src/         # Lint
npm run build           # Production build
```

### Git Workflow

**Branch naming**:
```
feature/issue-123-description
bugfix/issue-456-description
refactor/module-name
docs/update-guide
```

**Commits**:
```bash
git add <files>
git commit -m "type(scope): description"

# Types: feat, fix, refactor, docs, test, chore
# Examples:
#  - feat(auth): add admin password validation
#  - fix(sync): handle offline conflict resolution
#  - docs(api): update expense endpoint examples
```

---

## Configuration & Runtime

### Environment Variables

| Variable | Type | Required | Description |
|----------|------|----------|-------------|
| `PILLARS_DATABASE_URL` | URL | YES | PostgreSQL connection string |
| `PILLARS_SECRET_KEY` | String | YES | JWT signing key (min 32 chars) |
| `PILLARS_OPENAI_API_KEY` | String | YES | OpenAI API key |
| `PILLARS_APP_VERSION` | String | NO | Semantic version (0.1.0) |
| `PILLARS_ENVIRONMENT` | String | NO | development \| production |
| `PILLARS_LOG_LEVEL` | String | NO | DEBUG, INFO, WARNING, ERROR |
| `PILLARS_DB_POOL_SIZE` | Int | NO | Connection pool size (default: 5) |
| `PILLARS_DB_MAX_OVERFLOW` | Int | NO | Max overflow connections (default: 15) |
| `PILLARS_JWT_EXPIRY_HOURS` | Int | NO | User JWT expiry (default: 8) |
| `PILLARS_ADMIN_JWT_EXPIRY_HOURS` | Int | NO | Admin JWT expiry (default: 4) |

### Runtime Configuration (Admin-Managed)

Stored in `app_config` table, fetched by frontend via `GET /api/config/client`.

| Key | Type | Default | Controls |
|-----|------|---------|----------|
| `ai.allowed_categories` | JSON Array | 8 categories | Categories in ReviewForm dropdown |
| `ai.transcription_hint` | String | Arabic prompt | Whisper transcription hint |
| `ai.extraction_system_prompt` | String | Full prompt | GPT extraction system prompt |
| `feature.camera_capture_enabled` | Boolean | true | Show/hide camera on RecordPage |
| `feature.own_money_toggle_enabled` | Boolean | true | Show/hide "own money" in ReviewForm |
| `feature.status_labels_default` | Boolean | false | Default for status label display |
| `frontend.max_recording_duration_seconds` | Int | 120 | Max voice recording length |
| `frontend.sync_max_retries` | Int | 10 | Retries before permanently_failed |
| `frontend.auto_purge_days` | Int | 30 | Days before synced expenses auto-purge |

**Update via API**:
```bash
curl -X PUT http://localhost:8000/admin/config \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "updates": {
      "feature.camera_capture_enabled": "false",
      "frontend.max_recording_duration_seconds": "180"
    }
  }'
```

---

## Testing

### Backend Tests

**Directory**: `backend/tests/`

**Structure**:
```
tests/
├── unit/             # No DB dependency
│   ├── services/     # Service logic
│   ├── schemas/      # Pydantic validation
│   └── utils/
├── integration/      # With real DB
│   ├── routers/      # API endpoint tests
│   ├── services/     # Service + DB interaction
│   └── conftest.py   # Shared fixtures
└── conftest.py       # Pytest config
```

**Run**:
```bash
docker compose exec api pytest              # All
docker compose exec api pytest tests/unit/  # Unit only
docker compose exec api pytest -v -s        # Verbose + stdout
docker compose exec api pytest --cov app/   # Coverage
```

**Example test**:
```python
# tests/integration/test_expenses.py
import pytest
from sqlalchemy.ext.asyncio import AsyncSession

@pytest.mark.asyncio
async def test_create_expense(session: AsyncSession):
    expense = Expense(
        device_uuid=uuid.uuid4(),
        employee_id=1,
        amount=Decimal("150.50"),
    )
    session.add(expense)
    await session.commit()

    assert expense.id is not None
```

### Frontend Tests

**Directory**: `src/**/__tests__/`

**Tools**: Vitest, React Testing Library

**Structure**:
```
__tests__/
├── components/
│   ├── ReviewForm.test.tsx
│   └── ...
├── hooks/
│   ├── useVoiceRecorder.test.ts
│   └── ...
├── db/
│   └── expenses.test.ts
└── utils/
    └── diffEngine.test.ts
```

**Run**:
```bash
npm run test              # Jest/Vitest
npm run test -- --watch  # Watch
npm run test -- --coverage
```

**Example test**:
```typescript
// src/components/__tests__/ReviewForm.test.tsx
import { render, screen } from '@testing-library/react';
import { ReviewForm } from '../ReviewForm';

test('renders form fields', () => {
  render(<ReviewForm />);
  expect(screen.getByLabelText('Vendor')).toBeInTheDocument();
});
```

---

## Deployment

### Docker Build & Push

```bash
# Build API image
docker build -t my-registry/pillars-api:0.1.0 ./backend

# Push to registry
docker push my-registry/pillars-api:0.1.0

# Update docker-compose.yml to use pushed image
# (Currently builds locally: "image: fet-api")
```

### Production Environment Variables

```bash
PILLARS_ENVIRONMENT=production
PILLARS_LOG_LEVEL=WARNING

# Use strong secret key (generate: openssl rand -hex 32)
PILLARS_SECRET_KEY=<very-long-random-key>

# Use production DB URL (managed PostgreSQL)
PILLARS_DATABASE_URL=postgresql+psycopg://user:pass@prod.db.host/pillars_prod

# DB pool tuning for production
PILLARS_DB_POOL_SIZE=20
PILLARS_DB_MAX_OVERFLOW=40
```

### Frontend Build

```bash
npm run build           # Creates dist/ folder
# Deploy dist/ to static hosting (S3, Vercel, etc.)
```

### Docker Compose (Production)

```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  api:
    image: my-registry/pillars-api:0.1.0
    environment:
      PILLARS_ENVIRONMENT: production
      PILLARS_DATABASE_URL: ${DB_URL}
      PILLARS_SECRET_KEY: ${SECRET_KEY}
      PILLARS_OPENAI_API_KEY: ${OPENAI_KEY}
    ports:
      - "8000:8000"
    restart: always
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: pillars_prod
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  pg_data:
```

**Deploy**:
```bash
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml exec api alembic upgrade head
```

---

## Security

### Authentication

**Employee (Regular User)**:
- PIN: 4 digits, stored as bcrypt hash
- JWT: 8-hour expiry, signed with `PILLARS_SECRET_KEY`
- Token stored in localStorage (XSS vulnerability if compromised)

**Admin**:
- PIN + Password: both required for login
- JWT: 4-hour expiry (shorter for privileged access)
- Audit log: all actions tracked in `admin_audit_log`

### Rate Limiting

**IP-based login throttling** (slowapi):
- 5 failed attempts → 15-minute lockout
- Tracked in `rate_limit_attempts` table

**Per-user API rate limits**:
- Audio normalization: 5 per minute
- Transcription: 2 per minute
- Extraction: 2 per minute

### Data Protection

**In Transit**:
- HTTPS only (enforced in production)
- JWT in Authorization header (not cookies)

**At Rest**:
- PIN hashes: bcrypt (not reversible)
- Admin passwords: bcrypt (not reversible)
- Audio/image files: path stored (actual files on S3 or filesystem)

### Audit & Compliance

- **Admin audit log** — tracks all config changes, employee creation
- **Correction log** — user-submitted corrections (GDPR: user can request export)
- **API logs** — structured JSON logs (request ID, user ID, status, duration)

---

## Troubleshooting

### Docker Issues

**Containers won't start**:
```bash
# Check logs
docker compose logs -f api
docker compose logs -f db

# Restart services
docker compose restart

# Full reset (CAUTION: deletes DB volume!)
docker compose down -v
docker compose up -d
```

**Port conflicts**:
```bash
# Check what's using ports 5173 (frontend), 8000 (API), 5432 (DB)
lsof -i :5173
lsof -i :8000
lsof -i :5432

# Kill process or change docker-compose.yml ports
```

### Database Issues

**Migration fails**:
```bash
# Rollback to previous migration
docker compose exec api alembic downgrade -1

# Check status
docker compose exec api alembic current

# Re-apply
docker compose exec api alembic upgrade head
```

**Connection errors**:
```bash
# Verify DB is ready
docker compose exec api python -c "
from app.database import create_db_engine
engine = create_db_engine()
print('DB connection OK')
"
```

### API Issues

**400 Bad Request**:
- Validate JSON schema with `/docs`
- Check Content-Type header
- Inspect error response for details

**401 Unauthorized**:
- JWT missing or invalid
- Token expired (8-hour window)
- Re-login via `/auth/login`

**429 Too Many Requests**:
- Rate limited by IP (5 login attempts) or user (API limits)
- Wait 15 minutes or check `/admin/security/rate-limits`

**503 Service Unavailable**:
- OpenAI API down or unreachable
- Check `settings.openai_api_key`
- Verify network connectivity

### Frontend Issues

**Audio recording not working**:
- Check browser permissions (allow microphone)
- Verify MIME type detection (Chrome vs Firefox differ)
- Check `/dev/null` fallback in `useVoiceRecorder`

**Sync not working**:
- Check `navigator.onLine` in browser console
- Verify JWT in localStorage (`pillars-token`)
- Check browser IndexedDB in DevTools (Application tab)

**Blank admin page**:
- Admin module is lazy-loaded; check network tab in DevTools
- Verify `/admin/auth/login` returns valid token
- Check browser console for errors

### Performance

**Slow API responses**:
```bash
# Check DB query times
docker compose exec api psql -U pillars -d pillars_dev -c "
SELECT query, calls, mean_time FROM pg_stat_statements
ORDER BY mean_time DESC LIMIT 10;
"

# Add indexes if needed (via Alembic migration)
```

**Large bundle size**:
```bash
# Analyze frontend bundle
npm run build --analyze

# Tree-shake unused dependencies
npm prune --production
```

---

## Appendices

### A. Common SQL Queries

```sql
-- Daily expense count
SELECT DATE(created_at), COUNT(*)
FROM expenses
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY DATE(created_at);

-- Top vendors
SELECT vendor, COUNT(*)
FROM expenses
WHERE vendor IS NOT NULL
GROUP BY vendor
ORDER BY COUNT(*) DESC
LIMIT 10;

-- Per-employee usage
SELECT e.name, COUNT(a.id), SUM(a.total_tokens)
FROM employees e
LEFT JOIN ai_usage_log a ON e.id = a.employee_id
WHERE a.created_at > NOW() - INTERVAL '30 days'
GROUP BY e.id, e.name;

-- Failed syncs (offline conflicts)
SELECT COUNT(*) FROM expenses WHERE status = 'failed';
```

### B. Glossary (Project Terms)

| Term | Definition |
|------|-----------|
| **Device UUID** | Client-side unique identifier (persists across app reloads) |
| **Idempotency** | Submitting same expense twice returns cached response (no duplication) |
| **Conflict Resolution** | When offline data differs from server version, client timestamp wins |
| **Backoff** | Exponential delay before retrying failed sync (prevents thundering herd) |
| **Pre-fill** | AI populates form fields based on transcription (user can edit) |
| **Canonical Value** | Standardized vendor/category name (e.g., "Carrefour" for "Carrefure") |
| **Correction Pattern** | Recurring user-correction (e.g., "Carrefure" → "Carrefour" 120x) |
| **Lazy Loading** | Admin dashboard loaded only when `/admin/*` accessed |
| **Logical Properties** | CSS properties using `start`/`end` instead of `left`/`right` (RTL-safe) |

### C. Keyboard Shortcuts (Frontend)

None currently defined. Could add:
- `Ctrl+S` — Save form
- `Ctrl+Enter` — Submit
- `Escape` — Close modal
- `Arrow keys` — Navigate list

### D. Browser Support

| Browser | Status |
|---------|--------|
| Chrome 90+ | ✅ Full support (PWA, Service Worker) |
| Firefox 88+ | ✅ Full support |
| Safari 14+ | ✅ Full support (iOS PWA installation) |
| Edge 90+ | ✅ Full support (Chromium-based) |
| IE 11 | ❌ Not supported (no ES2020+) |

### E. Mobile Considerations

- **44x44px minimum tap targets** — for outdoor use, gloved fingers
- **Safe area insets** — `env(safe-area-inset-*)` for notched phones
- **Sunlight readability** — 7:1 contrast ratio, bold fonts
- **Bandwidth** — Bundle is ~300KB gzipped (works on slow 3G)
- **Battery** — Service Worker enables cached offline mode

---

## Further Reading

- **Frontend Architecture**: See `src/README.md` (if present)
- **Backend Architecture**: See `backend/README.md` (if present)
- **API Docs**: http://localhost:8000/docs (Swagger UI)
- **CLAUDE.md**: Project constitution + team guidelines

---

**End of Documentation**

*Generated: April 14, 2026
Version: 0.1.0
Last Reviewed: By Claude Code*
