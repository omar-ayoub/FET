# Pillars Voice Ops — Spec List & Execution Order

## The Sequence

```
[1] Frontend Shell ──→ [2] Backend + DB ──→ [3] PIN Auth (full-stack)
         │                      │
         ▼                      ▼
[4] Dexie Offline Store   [7] Audio Normalization (ffmpeg)
         │                      │
    ┌────┴────┐                 ▼
    ▼         ▼          [8] AI Transcription + Extraction
[5] Voice  [6] Camera          │
 Recorder   Capture            ▼
    │         │          [9] Review & Edit UX
    └────┬────┘                │
         ▼                     ▼
      [10] Sync Engine
              │
              ▼
      [11] Deployment
```

## Workflow for each spec

```
1. /speckit.specify <paste prompt>
2. /speckit.plan        ← generates implementation plan from spec
3. /speckit.tasks       ← generates task checklist from plan
4. Code it (implement tasks in order)
5. Test it (verify acceptance criteria)
6. /commit              ← commit the module
7. Move to next spec
```

---

## Spec 1 — Frontend Shell & PWA Scaffold

**What it delivers:** A working React PWA shell with Tailwind RTL/LTR, bilingual i18n (Arabic/English), service worker caching, and offline app shell. No features yet — just the foundation.

**Testable when:** App loads on mobile Chrome/Safari, language switches between Arabic (RTL) and English (LTR), works in airplane mode (shell only), Lighthouse PWA score 90+.

**Prompt:**
```
/speckit.specify Frontend PWA Shell & i18n Scaffold — Create the foundational React 18+ PWA using Vite 6.x with vite-plugin-pwa v1.0+, TypeScript strict mode, and Tailwind CSS 3.x with RTL plugin. Must include: (1) PWA manifest with standalone display mode, proper icons, and theme color, (2) Service worker that caches all app shell assets for full offline operation, (3) Bilingual i18n system using react-i18next supporting Arabic (default, RTL) and English (LTR) with a language switcher component, (4) Tailwind RTL/LTR layout that toggles dynamically based on selected language using dir attribute, (5) Base layout component with 44px minimum tap targets for mobile, proper viewport meta tag, and safe-area-inset handling for iOS notch devices, (6) All numeric displays must use Western numerals (0-9) only — no Arabic-Indic numerals anywhere. Target browsers: Chrome Android, Safari iOS 16.4+, Chrome Desktop. This is Module 1 of 11 in the Pillars Voice Ops project — an offline-first expense capture PWA for field employees in Egypt. No backend integration yet. Tech stack is strictly enforced per project constitution.
```

---

## Spec 2 — Backend Foundation & Database

**What it delivers:** FastAPI project with Docker, PostgreSQL 16, all 4 SQLAlchemy 2.0 models, Alembic migrations, health endpoint, structured logging, async connection pooling.

**Testable when:** `docker compose up` starts all services, `alembic upgrade head` creates all tables, `GET /health` returns 200 with DB ping, all 4 tables have correct schema verified via `psql`.

**Prompt:**
```
/speckit.specify Backend Foundation & Database — Create the FastAPI 0.130+ backend with Python 3.12+, PostgreSQL 16, and Docker Compose infrastructure. Must include: (1) FastAPI project with async endpoints, Pydantic V2 ONLY (from pydantic import BaseModel, Field, ConfigDict — V1 syntax banned), structured project layout with routers/services/repositories separation for modularity, (2) SQLAlchemy 2.0+ with DeclarativeBase, Mapped[], mapped_column() for all 4 tables: employees (id, pin_hash, name, is_active), expenses (id, device_uuid unique+indexed, employee_id FK, amount Numeric(10,2), currency, vendor, category, project, notes, audio_path, image_path, transcription_raw, status, created_at), corrections (id, expense_device_uuid FK, field_name, ai_value, corrected_value, transcription_context, employee_id FK, created_at), entity_glossary (id, field_name, canonical_value, aliases JSON, usage_count, last_used_at, is_active), (3) Alembic migrations with rollback support, (4) psycopg 3 async driver with connection pooling, (5) Health endpoint that pings DB and returns status, (6) Structured logging (not print statements), (7) Docker Compose with python:3.12-slim, postgres:16-alpine containers, (8) Proper indexes on device_uuid, employee_id, status, created_at, and composite indexes for common query patterns, (9) Environment configuration via .env with validation. This is Module 2 of 11 — backend foundation for Pillars Voice Ops. No auth yet, no business logic — just the infrastructure and schema.
```

---

## Spec 3 — PIN Authentication (Full-Stack)

**What it delivers:** Login screen (Arabic/English), FastAPI auth endpoint, bcrypt PIN hashing, JWT issuance, rate limiting, protected route middleware.

**Testable when:** User enters 4-digit PIN on mobile, gets JWT, can access a protected test endpoint. 6th wrong attempt within 15 minutes returns 429. JWT expires after 8 hours.

**Prompt:**
```
/speckit.specify PIN Authentication Full-Stack — Implement 4-digit PIN authentication spanning frontend and backend. Frontend: (1) Arabic/English login screen with numeric PIN pad optimized for mobile (large touch targets), (2) JWT stored in secure localStorage, (3) Auth context/provider that protects all app routes, (4) Automatic redirect to login on 401 responses. Backend: (1) POST /api/auth/login endpoint accepting {pin: string} and returning JWT, (2) PIN hashing with bcrypt (NOT SHA-256), (3) Rate limiting: 5 failed attempts per IP per 15-minute window returns 429 with lockout, (4) JWT with 8-hour expiry using python-jose, (5) Dependency injection middleware that validates JWT on all protected endpoints, (6) POST /api/auth/verify endpoint to check token validity, (7) Pydantic V2 request/response models for all auth endpoints. Security requirements: timing-safe PIN comparison, no PIN echoing in responses, rate limit state must survive server restarts (use DB or Redis). This builds on Spec 1 (frontend shell) and Spec 2 (backend + employees table). Module 3 of 11 for Pillars Voice Ops.
```

---

## Spec 4 — Dexie.js Offline Store

**What it delivers:** Complete client-side IndexedDB database with all 3 tables, TypeScript interfaces, UUID generation, reactive hooks, and offline data layer.

**Testable when:** Can create/read/update/delete expenses, corrections, and glossary entries in browser DevTools IndexedDB. `useLiveQuery` hooks reactively update UI. UUID generation produces valid v4 UUIDs. All operations work in airplane mode.

**Prompt:**
```
/speckit.specify Dexie.js Offline Store — Implement the complete client-side IndexedDB database using Dexie.js v4.x with dexie-react-hooks. Must include: (1) Three tables: expenses (primary key: device_uuid string, indexed: status, employee_id, created_at), corrections (auto-increment id, indexed: expense_device_uuid, field_name, synced), entityGlossary (auto-increment id, indexed: field_name, canonical_value, usage_count), (2) Full TypeScript interfaces: LocalExpense (with audio_blob, image_blob, audio_mime_type, ai_output, status as draft|pending_sync|synced|error), LocalCorrection (with synced boolean), LocalGlossaryEntry (with aliases string array), ExtractedExpense, (3) UUID v4 generation utility for device_uuid, (4) Custom React hooks using useLiveQuery for: useExpenses(filter), useExpenseByUuid(uuid), usePendingSyncCount(), useCorrections(expenseUuid), useGlossary(fieldName), (5) Data access service layer with CRUD operations for each table, (6) Status management: draft → pending_sync → synced/error transitions. This is the offline data foundation — all subsequent features (voice, camera, sync) depend on this store. Module 5 of 11 for Pillars Voice Ops. Builds on Spec 1 (frontend shell).
```

---

## Spec 5 — Voice Recorder Component

**What it delivers:** Hold-to-record button, cross-browser MediaRecorder with MIME detection, audio blob saved to Dexie with correct mime type.

**Testable when:** Hold button on Chrome → records webm/opus. Hold on Safari iOS → records mp4/aac. Release saves blob to Dexie expenses table. Playback works. Works offline.

**Prompt:**
```
/speckit.specify Voice Recorder Component — Implement the hold-to-record voice capture component with cross-browser audio format handling. Must include: (1) VoiceRecorder React component with hold-to-record UX (press and hold = recording, release = stop), visual recording indicator with duration timer, (2) MIME type detection using MediaRecorder.isTypeSupported() — priority order: audio/webm;codecs=opus (Chrome), audio/mp4 (Safari/iOS), audio/ogg;codecs=opus (Firefox), (3) Store audio_blob AND audio_mime_type to Dexie.js LocalExpense record, (4) Audio playback component to review recording before proceeding, (5) Re-record capability (overwrite previous recording), (6) Microphone permission handling with user-friendly Arabic/English error messages for denied permissions, (7) Mobile-optimized: large record button, haptic feedback if available, works in both portrait and landscape. Must handle edge cases: permission denied, MediaRecorder not supported, recording interrupted by phone call, iOS Safari audio session conflicts. All recordings stored locally — no network required. Builds on Spec 1 (frontend) and Spec 4 (Dexie store). Module 3 of 11 for Pillars Voice Ops.
```

---

## Spec 6 — Camera Capture Component

**What it delivers:** Receipt photo capture, client-side JPEG compression to <500KB, stored to Dexie alongside expense.

**Testable when:** Take photo on mobile, verify compressed to <500KB JPEG in Dexie. Can preview photo. Can retake. Works offline.

**Prompt:**
```
/speckit.specify Camera Capture Component — Implement receipt photo capture with client-side compression. Must include: (1) CameraCapture React component using <input type="file" accept="image/*" capture="environment"> for native camera access on mobile, (2) Client-side image compression to JPEG <500KB using canvas API or browser-image-compression library, (3) Image preview with retake option, (4) Store compressed image_blob to Dexie.js LocalExpense record, (5) Handle both camera capture (mobile) and file upload (desktop) gracefully, (6) Arabic/English error messages for camera permission denied or unsupported browser, (7) Image orientation correction (EXIF rotation fix) for iOS photos that appear rotated. Edge cases: camera not available (desktop fallback to file picker), very large photos (>10MB source), HEIC format from iOS (convert to JPEG). All photos stored locally — no network required. Builds on Spec 1 (frontend) and Spec 4 (Dexie store). Module 4 of 11 for Pillars Voice Ops.
```

---

## Spec 7 — Audio Normalization Service

**What it delivers:** Backend ffmpeg pipeline that accepts any audio format and outputs 16kHz mono WAV.

**Testable when:** Upload audio/webm → get 16kHz mono WAV. Upload audio/mp4 → get 16kHz mono WAV. Upload audio/ogg → get 16kHz mono WAV. Malformed audio returns proper error. ffmpeg runs inside Docker container.

**Prompt:**
```
/speckit.specify Audio Normalization Service — Implement the backend audio format normalization pipeline using ffmpeg. Must include: (1) FastAPI endpoint POST /api/audio/normalize that accepts multipart audio upload with any MIME type, (2) ffmpeg conversion to 16kHz mono WAV format (required by OpenAI transcription API), (3) Input validation: reject files >25MB, reject non-audio MIME types, validate audio stream is decodable, (4) Temporary file handling with proper cleanup (use tempfile module, cleanup in finally block), (5) ffmpeg installed in the python:3.12-slim Docker container via Dockerfile, (6) Async processing — ffmpeg runs in subprocess without blocking the event loop (use asyncio.create_subprocess_exec), (7) Structured error responses for: ffmpeg failure, corrupt audio, unsupported format, file too large, (8) Health check that verifies ffmpeg is installed and functional. This prevents the known Safari/OpenAI truncation bug where non-WAV formats produce incomplete transcriptions. Endpoint is JWT-protected. Builds on Spec 2 (backend) and Spec 3 (auth). Module 7 of 11 for Pillars Voice Ops.
```

---

## Spec 8 — AI Transcription & Extraction Pipeline

**What it delivers:** Backend pipeline: normalized audio → OpenAI transcription → GPT-4o-mini extraction with dynamic prompt injection from corrections/glossary.

**Testable when:** Send WAV audio → get Arabic transcription back. Send transcription → get structured JSON {amount, vendor, category, project, notes}. Corrections/glossary entries influence extraction output. Token cap at 1500 enforced.

**Prompt:**
```
/speckit.specify AI Transcription & Extraction Pipeline — Implement the two-stage AI processing pipeline using OpenAI APIs. Stage 1 — Transcription: (1) POST /api/ai/transcribe endpoint that sends normalized WAV audio to OpenAI gpt-4o-mini-transcribe via /v1/audio/transcriptions with language="ar", (2) Return raw Arabic transcription text, (3) OpenAI Python SDK v1.0.0+ (client = OpenAI()). Stage 2 — Extraction: (1) POST /api/ai/extract endpoint that sends Arabic transcription to GPT-4o-mini via /v1/chat/completions, (2) build_extraction_prompt() function that dynamically constructs the system prompt by injecting: top 10 corrections by frequency (deduplicated) as PAST CORRECTIONS section, top 30 glossary entries by usage_count as KNOWN ENTITIES section, (3) Total injection capped at 1500 tokens — truncate lowest-frequency first, (4) Response parsed to structured JSON: {amount: number, vendor: string, category: string, project: string|null, notes: string|null}, (5) Categories constrained to: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other. Combined endpoint: (1) POST /api/ai/process that chains normalize → transcribe → extract in one call, returns both transcription and extracted data. Error handling for: OpenAI rate limits (retry with backoff), invalid JSON response (re-prompt once), network failure. All endpoints JWT-protected. Builds on Spec 2 (backend), Spec 3 (auth), Spec 7 (audio normalization). Module 8 of 11 for Pillars Voice Ops.
```

---

## Spec 9 — Review & Edit UX + Diff Engine

**What it delivers:** Editable expense form pre-filled with AI output, glossary autocomplete, correction diff engine that detects changes and updates local corrections/glossary.

**Testable when:** AI output fills form, user edits vendor → correction recorded in Dexie. Amount changed by >5% → correction recorded. Autocomplete suggests from local glossary. Raw transcription shown above form. "Confirm & Sync" disabled until required fields filled.

**Prompt:**
```
/speckit.specify Review & Edit UX with Diff Engine — Implement the human-in-the-loop review form and correction feedback capture system. Review Form: (1) ExpenseReviewForm component pre-filled with AI extraction output (ExtractedExpense), (2) Fields: Amount (number input, Western numerals only), Vendor (text input with autocomplete from local entityGlossary), Category (dropdown: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other + free-text Other), Project (dropdown populated from local glossary), Notes (textarea), (3) Raw transcription text displayed above form for cross-reference, (4) "Confirm & Sync" button disabled until amount and vendor are filled, (5) All labels in Arabic/English via i18n. Diff Engine — captureCorrections() function: (1) Runs on confirm — compares each field (vendor, category, project, amount) between AI output and user's final values, (2) Only changed fields generate LocalCorrection records in Dexie, (3) Amount corrections only recorded when difference exceeds 5%, (4) Each correction also updates local entityGlossary: adds alias to existing entry or creates new entry, increments usage_count, updates last_used_at. Autocomplete: (1) Vendor/Project fields query local entityGlossary via Dexie for suggestions, (2) Ranked by usage_count descending, (3) Works fully offline. Builds on Spec 1 (frontend + i18n), Spec 4 (Dexie store). Module 9 of 11 for Pillars Voice Ops.
```

---

## Spec 10 — Sync Engine

**What it delivers:** Foreground sync that uploads pending expenses/corrections/glossary to backend with full idempotency, connectivity detection via /health ping, iOS-safe (no Background Sync).

**Testable when:** Create expense offline → go online → auto-syncs within 30s. Re-upload same expense → 200 (no duplicate). Corrections sync alongside expenses. Pending/synced count updates in real-time. Kill network mid-sync → resumes cleanly on reconnect.

**Prompt:**
```
/speckit.specify Sync Engine — Implement the foreground-only bidirectional sync system with full idempotency. Connectivity Detection: (1) Poll GET /health every 30 seconds in foreground — do NOT use navigator.onLine, (2) Also trigger sync on app focus/visibilitychange resume event, (3) Manual "Sync Now" button in UI, (4) Connection status indicator in app header (online/offline with Arabic/English labels). Upload Sync (client → server): (1) Sync service queries Dexie for expenses with status=pending_sync, (2) For each: upload audio_blob and image_blob as multipart to POST /api/expenses, (3) Backend uses device_uuid unique constraint — re-uploads return 200 with existing record (not 409), (4) On success: update local expense status to synced, (5) On failure: update status to error with error message, (6) Sync corrections: POST /api/corrections batch endpoint, mark synced=true locally, (7) Sync glossary updates: POST /api/glossary/sync endpoint. Backend Sync Endpoints: (1) POST /api/expenses — create or return existing by device_uuid, accepts multipart (audio file, image file, JSON metadata), (2) POST /api/corrections/batch — accept array of corrections, upsert by expense_device_uuid + field_name, (3) POST /api/glossary/sync — merge client glossary updates with server state (higher usage_count wins). Resilience: (1) Sync queue processes one expense at a time (no parallel uploads on slow connections), (2) Failed items retry on next sync cycle, (3) Exponential backoff on repeated failures (max 5 minutes), (4) All sync operations are idempotent — safe to retry. UI: pending count badge, sync progress indicator, last synced timestamp. iOS-safe: NO Background Sync API usage. All foreground-only. Builds on all previous specs. Module 10 of 11 for Pillars Voice Ops.
```

---

## Spec 11 — Deployment & Production Configuration

**What it delivers:** Production Docker Compose, Nginx Proxy Manager config, SSL, environment management, production hardening.

**Testable when:** `docker compose -f docker-compose.prod.yml up` launches full stack on VPS. HTTPS works. All endpoints respond. PWA installs from served URL. Mobile devices can access and use the full app.

**Prompt:**
```
/speckit.specify Deployment & Production Configuration — Configure the production deployment stack for Hostinger VPS (Ubuntu). Docker Compose Production: (1) docker-compose.prod.yml with: node:20-alpine serving built frontend static files, python:3.12-slim backend with ffmpeg installed and gunicorn/uvicorn workers, postgres:16-alpine with persistent volume and tuned postgresql.conf (shared_buffers, work_mem, effective_cache_size for VPS resources), (2) Nginx Proxy Manager container for reverse proxy + automatic SSL via Let's Encrypt, (3) Network isolation: frontend/backend on public network, backend/postgres on private network. Environment Management: (1) .env.example with all required variables documented, (2) Secrets: OPENAI_API_KEY, JWT_SECRET, DATABASE_URL, (3) No secrets in Docker images or git history. Production Hardening: (1) CORS locked to production domain only, (2) CSP headers (Content-Security-Policy) blocking inline scripts, (3) Rate limiting at Nginx level in addition to application level, (4) HTTPS-only with HSTS, (5) Backend runs as non-root user in container, (6) Health checks in Docker Compose for auto-restart, (7) Log rotation configuration, (8) Gzip compression for static assets. PWA Serving: (1) Frontend built with Vite production build, (2) Service worker and manifest served with correct headers, (3) Cache-Control headers: immutable for hashed assets, no-cache for service worker. Monitoring: (1) Basic uptime check script, (2) Disk space and memory alerts. Builds on all previous specs. Module 11 of 11 for Pillars Voice Ops.
```
