<!--
  SYNC IMPACT REPORT
  ==================
  Version change: 1.0.0 → 1.1.0
  Bump rationale: MINOR — Principle IV redefined from Arabic-only to
  bilingual (Arabic + English), numeral policy changed to English-only.
  Out of Scope updated to remove "Multi-language UI".

  Modified principles:
    - IV. "Arabic-First UX" → "Bilingual Arabic/English UX"

  Added sections: None
  Removed sections: None

  Templates requiring updates:
    ✅ .specify/templates/plan-template.md — no changes needed
    ✅ .specify/templates/spec-template.md — no changes needed
    ✅ .specify/templates/tasks-template.md — no changes needed

  Follow-up TODOs:
    - Module 1 (Project Scaffolding) must include i18n setup for
      Arabic + English language switching
-->

# Pillars Voice Ops Constitution

## Core Principles

### I. Offline-First Architecture (NON-NEGOTIABLE)

All data capture and core UX MUST function without network connectivity.
Network is an enhancement, never a requirement.

- All expense data (audio, images, form fields) MUST be saved to
  IndexedDB via Dexie.js with device-generated UUIDs before any
  network request is attempted
- `navigator.onLine` MUST NOT be used for connectivity detection;
  the app MUST ping the server's `/health` endpoint instead
- iOS does NOT support Background Sync API; all sync MUST be
  foreground-only (polling every 30s, on app focus/resume, or
  manual "Sync Now" button)
- The UI MUST display pending/synced counts at all times
- PWA service worker MUST cache all app shell assets for full
  offline operation

### II. Human-in-the-Loop Review

AI output MUST NEVER be auto-committed to the database. Every
AI-extracted field MUST pass through an editable review form before
confirmation.

- The review form MUST display: Amount (number input), Vendor
  (text + autocomplete from glossary), Category (dropdown + Other),
  Project (dropdown from glossary), Notes (textarea)
- Raw transcription text MUST be shown above the form for
  cross-reference
- "Confirm & Sync" MUST be disabled until all required fields
  are filled
- On confirm, the diff engine (`captureCorrections()`) MUST run
  to detect and record corrections

### III. Self-Learning AI via Correction Feedback

The system MUST improve extraction accuracy over time without
model fine-tuning, using a three-layer learning loop.

- **Layer 1 — Correction pairs**: When a user edits an AI-extracted
  field, the original AI value and corrected value MUST be stored
  in the `corrections` table
- **Layer 2 — Entity glossary**: Canonical names MUST be auto-built
  from correction frequency (e.g., "كارفور" → "Carrefour Maadi")
- **Layer 3 — Dynamic prompt injection**: Before every extraction
  call, the backend MUST fetch top 10 corrections (by frequency,
  deduplicated) and top 30 glossary entries (by usage_count),
  injecting them as `KNOWN ENTITIES:` and `PAST CORRECTIONS:`
  sections in the GPT-4o-mini system prompt
- Injection payload MUST be capped at 1,500 tokens; lowest-frequency
  entries truncated first
- Amount corrections MUST only be recorded when the difference
  exceeds 5%
- Conflicting corrections from different employees: most frequent
  value wins

### IV. Bilingual Arabic/English UX

The UI MUST support both Arabic and English with proper layout
switching. Arabic is the default language. Egyptian Arabic dialect
is the primary speech input language.

- The app MUST provide a language switcher (Arabic / English)
- When Arabic is active, RTL layout MUST be enforced via Tailwind
  CSS RTL plugin; when English is active, LTR layout MUST apply
- All UI labels, buttons, and messages MUST be available in both
  Arabic and English using an i18n framework (e.g., react-i18next)
- All numeric values (amounts, counts, IDs) MUST be displayed in
  English/Western numerals (0-9) only — Arabic-Indic numerals
  (٠١٢٣٤٥٦٧٨٩) MUST NOT be used anywhere in the UI or storage
- Speech transcription MUST use `language="ar"` with a system
  prompt hint for Egyptian Arabic dialect (voice input remains
  Arabic regardless of UI language)

### V. Audio Format Safety (NON-NEGOTIABLE)

Cross-browser audio format differences MUST be handled to prevent
data loss and transcription failures.

- Frontend MUST detect the best supported MIME type using
  `MediaRecorder.isTypeSupported()` and record accordingly
  (Safari/iOS → audio/mp4 AAC, Chrome → audio/webm Opus,
  Firefox → audio/ogg Opus)
- The `audio_mime_type` MUST be stored alongside the audio blob
  in Dexie.js
- Backend MUST normalize ALL uploaded audio through ffmpeg to
  16kHz mono WAV before sending to OpenAI transcription API
- This normalization is mandatory to prevent the known Safari/OpenAI
  truncation bug where non-WAV formats produce incomplete
  transcriptions

### VI. Idempotent Sync & UUID Deduplication

All sync operations MUST be idempotent. Duplicate uploads MUST
be safe and produce no errors or duplicate records.

- Every expense MUST be assigned a device-generated UUID at
  creation time (client-side)
- The `device_uuid` column in PostgreSQL MUST have a unique
  constraint with an index
- Re-uploading an expense with an existing `device_uuid` MUST
  return HTTP 200 (not 409 Conflict)
- Corrections and glossary entries MUST sync alongside expenses
  during the normal sync cycle
- Sync triggers: `/health` polling every 30s, app focus/resume
  event, manual "Sync Now" button

### VII. PIN Authentication Security

Authentication MUST use a 4-digit PIN with proper cryptographic
hashing and rate limiting.

- PINs MUST be hashed with bcrypt (NOT SHA-256 or any other
  algorithm)
- Rate limiting: 5 failed attempts per IP per 15-minute window
  triggers a lockout
- JWT tokens MUST have 8-hour expiry
- JWTs stored in httpOnly cookies or secure localStorage
- All API endpoints MUST require a valid JWT
- JWT implementation MUST use python-jose

### VIII. Strict Tech Stack Enforcement

The following technology choices are mandatory and MUST NOT be
substituted without a constitution amendment.

- **Frontend**: React 18+ (functional components, hooks only —
  NO class components), Vite 6.x+ with vite-plugin-pwa v1.0+
  (NOT Next.js, NOT CRA), Tailwind CSS 3.x+ with RTL plugin,
  Dexie.js v4.x with dexie-react-hooks, TypeScript strict mode
- **Backend**: Python 3.12+, FastAPI 0.130+ with async endpoints,
  Pydantic V2 ONLY (`from pydantic import BaseModel, Field,
  ConfigDict`) — V1 syntax is banned, SQLAlchemy 2.0+ with
  DeclarativeBase/Mapped[]/mapped_column() — no legacy Column(),
  PostgreSQL 16 with psycopg 3 async driver
- **AI APIs**: OpenAI gpt-4o-mini-transcribe via
  `/v1/audio/transcriptions` (NOT whisper-1), GPT-4o-mini via
  `/v1/chat/completions`, OpenAI Python SDK v1.0.0+
- **Infrastructure**: Docker Compose with node:20-alpine,
  python:3.12-slim, postgres:16-alpine, ffmpeg in backend
  container, Nginx Proxy Manager, deployed on Hostinger VPS

## Technical Constraints

These constraints apply across all modules and MUST be respected
in every implementation decision.

**Database Schema**: Exactly 4 PostgreSQL tables (`employees`,
`expenses`, `corrections`, `entity_glossary`) using SQLAlchemy 2.0+
DeclarativeBase with `Mapped[]` and `mapped_column()`. No legacy
`Column()` syntax permitted.

**Dexie.js Schema**: 3 local tables (`expenses`, `corrections`,
`entityGlossary`) mirroring PostgreSQL structure. Primary key for
expenses is `device_uuid` (string), not auto-increment.

**Performance Requirements**:
- PWA MUST score 90+ on Lighthouse PWA audit
- First load MUST complete in < 3 seconds on 3G connection
- Non-AI API responses MUST be < 500ms
- AI processing (transcription + extraction) MUST complete in
  < 10 seconds end-to-end
- Offline mode MUST work in airplane mode

**Browser Support**: Chrome (Android), Safari (iOS 16.4+),
Chrome (Desktop). These are the only required targets.

**Out of Scope for v1.0**: ERP auto-sync, role-based access
control, receipt OCR, push notifications, admin UI for glossary
management.

## Development Workflow

Implementation MUST follow this 11-module execution order.
Each module builds on the previous and MUST NOT be started
until its prerequisites are complete.

1. **Project Scaffolding** — Vite + React + TypeScript +
   Tailwind + PWA plugin + Dexie.js database file
2. **PIN Auth Module** — Login screen + FastAPI JWT endpoint +
   bcrypt + rate limiter
3. **Voice Recorder Component** — MediaRecorder + MIME detection +
   hold-to-record + blob storage to Dexie.js
4. **Camera Capture Component** — Receipt photo + client-side
   JPEG compression to < 500KB
5. **Dexie.js Offline Store** — All 3 local tables + UUID
   generation + useLiveQuery hooks + TypeScript interfaces
6. **Backend API + Database** — FastAPI + all 4 SQLAlchemy
   models + Docker + PostgreSQL + Alembic migrations
7. **Audio Normalization** — ffmpeg in backend container for
   format conversion to 16kHz mono WAV
8. **AI Transcription + Extraction** — gpt-4o-mini-transcribe +
   GPT-4o-mini with `build_extraction_prompt()`
9. **Review & Edit UX** — Editable form + glossary autocomplete +
   `captureCorrections()` diff engine
10. **Sync Engine** — Idempotent expense upload + correction sync +
    glossary sync + /health polling + iOS foreground-only fallback
11. **Deployment** — Docker Compose on VPS + Nginx Proxy Manager +
    SSL + environment variables

Each module MUST be validated against the Core Principles before
moving to the next. Specifically:
- Modules 1–5 MUST maintain full offline functionality
- Module 2 MUST comply with Principle VII (PIN Security)
- Module 3 MUST comply with Principle V (Audio Format Safety)
- Modules 8–9 MUST comply with Principles II and III
  (Human-in-the-Loop + Self-Learning AI)
- Module 10 MUST comply with Principle VI (Idempotent Sync)

## Governance

This constitution is the authoritative reference for all
architectural and implementation decisions in the Pillars Voice Ops
project. It supersedes any conflicting guidance in other documents.

**Amendment Procedure**:
1. Propose the change with rationale and impact assessment
2. Update this constitution file with new version number
3. Update the Sync Impact Report at the top of this file
4. Propagate changes to dependent templates if affected
5. Commit with message format:
   `docs: amend constitution to vX.Y.Z (<change summary>)`

**Versioning Policy** (Semantic Versioning):
- **MAJOR**: Removal or redefinition of a core principle, or
  backward-incompatible governance change
- **MINOR**: New principle or section added, or material expansion
  of existing guidance
- **PATCH**: Clarifications, wording fixes, non-semantic refinements

**Compliance Review**:
- All implementation work MUST be checked against the relevant
  Core Principles before completion
- The Constitution Check section in plan.md MUST reference
  specific principles by number (e.g., "Principle V compliance
  verified for audio handling")
- Any deviation from a principle MUST be documented in the
  Complexity Tracking table with justification

**Version**: 1.1.0 | **Ratified**: 2026-03-23 | **Last Amended**: 2026-03-23
