# Implementation Plan: Review & Edit UX with Diff Engine + Sync Engine

**Branch**: `009-review-edit-sync` | **Date**: 2026-03-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/009-review-edit-sync/spec.md`

## Summary

Module 9 implements the human-in-the-loop review gate, correction diff engine, glossary autocomplete, connectivity detection, and foreground sync engine. The review form pre-fills AI-extracted expense values, runs a diff against user edits on confirm to generate `LocalCorrection` records and update the entity glossary, then transitions the expense to `pending_sync`. The sync engine polls `/health` every 30 seconds, triggers uploads on reconnect or manual action, processes expenses sequentially with exponential backoff, and batches corrections and glossary updates to the backend.

## Technical Context

**Language/Version**: TypeScript 5 (frontend), Python 3.12 (backend)
**Primary Dependencies**: React 18, Dexie.js v4, FastAPI 0.130+, SQLAlchemy 2.0+
**Storage**: IndexedDB via Dexie.js (local), PostgreSQL 16 (backend), local filesystem for blobs
**Testing**: Vitest (frontend unit), pytest + httpx (backend), Playwright (E2E)
**Target Platform**: PWA — Chrome Android, Safari iOS 16.4+, Chrome Desktop
**Project Type**: Full-stack web application (PWA frontend + FastAPI backend)
**Performance Goals**: Autocomplete <200ms with 1k+ entries; sync latency <30s after reconnect
**Constraints**: Offline-first; no Background Sync API; no `navigator.onLine`; all blobs stored in Dexie before network attempts
**Scale/Scope**: Single-user per device; ~50 expenses/day typical; glossary up to ~1,000 entries

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| **I. Offline-First** | All expense data saved to Dexie before any network request. Health polling via `/health` endpoint. No Background Sync API. Foreground sync only via 30s polling + visibilitychange + manual button. | ✅ PASS |
| **II. Human-in-the-Loop** | ReviewForm pre-fills all fields, shows raw transcription, requires amount+vendor before confirm, runs `captureCorrections()` diff engine on submit. | ✅ PASS |
| **III. Self-Learning AI** | Diff engine captures corrections for vendor/category/project/amount (5% threshold). `upsertGlossaryEntry` updates entity glossary on every correction. | ✅ PASS |
| **IV. Bilingual Arabic/English** | All UI strings in `en.json` + `ar.json`. Logical CSS properties (`ps-*`, `pe-*`). Western numerals only in amount field. | ✅ PASS |
| **V. Audio Format Safety** | Audio blobs already stored with MIME type (Module 5). Sync uploads blob as-is; backend normalizes via ffmpeg (Module 7). | ✅ PASS |
| **VI. Idempotent Sync** | `POST /api/expenses` deduplicates by `device_uuid` (returns 200, not 409). Corrections skip duplicates. Glossary merge strategy. | ✅ PASS |
| **VII. PIN Authentication** | All three new endpoints use `get_current_employee` dependency (JWT required). 401 aborts sync cycle. | ✅ PASS |
| **VIII. Tech Stack** | React hooks only; Dexie v4; FastAPI async; Pydantic V2; SQLAlchemy 2.0+ DeclarativeBase/Mapped[]. | ✅ PASS |

**No constitution violations. No complexity tracking entries required.**

## Project Structure

### Documentation (this feature)

```text
specs/009-review-edit-sync/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── review-form.md   # ReviewForm component + diff engine contract
│   ├── sync-endpoints.md # Backend API contracts (3 endpoints)
│   └── sync-service.md  # Frontend sync hooks + service contract
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
# Frontend additions
src/
├── components/
│   ├── ReviewForm.tsx              # NEW — review form + diff engine trigger
│   └── AutocompleteSuggestions.tsx # NEW — inline autocomplete dropdown
├── hooks/
│   ├── useHealthPoller.ts          # NEW — /health polling + visibilitychange
│   ├── useSyncService.ts           # NEW — sync cycle orchestration
│   └── useDiffEngine.ts            # NEW — diff engine hook wrapper
├── services/
│   └── syncService.ts              # NEW — uploadExpense, batchCorrections, syncGlossary
├── utils/
│   └── diffEngine.ts               # NEW — pure diff function
├── pages/
│   ├── RecordPage.tsx              # UPDATED — navigate to ReviewForm after AI extraction
│   └── ExpensesPage.tsx            # UPDATED — list with sync status indicators
└── i18n/locales/
    ├── en.json                     # UPDATED — review + sync i18n keys
    └── ar.json                     # UPDATED — review + sync i18n keys (Arabic)

# Backend additions
backend/app/
├── routers/
│   ├── expenses.py                 # NEW — POST /api/expenses
│   ├── corrections.py              # NEW — POST /api/corrections/batch
│   └── glossary.py                 # NEW — POST /api/glossary/sync
├── schemas/
│   ├── expenses.py                 # NEW — ExpenseUploadMetadata, ExpenseUploadResponse
│   ├── corrections.py              # NEW — BatchCorrectionsRequest/Response
│   └── glossary.py                 # NEW — GlossarySyncRequest/Response
├── services/
│   ├── expense_service.py          # NEW — upload + deduplication
│   ├── correction_service.py       # NEW — batch ingest
│   └── glossary_service.py         # NEW — merge logic
└── alembic/versions/
    └── XXXX_add_sync_fields.py     # NEW — status enum + retry columns

# Backend test additions
backend/tests/
├── unit/
│   ├── test_expense_service.py     # NEW
│   ├── test_correction_service.py  # NEW
│   └── test_glossary_service.py    # NEW
└── integration/
    ├── test_expenses_upload.py     # NEW
    ├── test_corrections_batch.py   # NEW
    └── test_glossary_sync.py       # NEW

# Frontend test additions
src/
├── hooks/__tests__/
│   ├── useHealthPoller.test.ts     # NEW
│   └── useSyncService.test.ts      # NEW
├── utils/__tests__/
│   └── diffEngine.test.ts          # NEW
└── components/__tests__/
    └── ReviewForm.test.tsx         # NEW
```

**Structure Decision**: Web application structure (Option 2) already established by Modules 1–2. Module 9 extends both `src/` (frontend) and `backend/` without introducing new top-level directories.

## Complexity Tracking

No constitution violations found. No entries required.
