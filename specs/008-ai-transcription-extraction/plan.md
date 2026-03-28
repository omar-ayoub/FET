# Implementation Plan: AI Transcription & Extraction Pipeline

**Branch**: `008-ai-transcription-extraction` | **Date**: 2026-03-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/008-ai-transcription-extraction/spec.md`

## Summary

Expose three FastAPI endpoints — `POST /api/ai/transcribe`, `POST /api/ai/extract`, and `POST /api/ai/process` — that together form a voice-to-structured-expense pipeline. Transcription uses OpenAI `gpt-4o-mini-transcribe`; extraction uses `gpt-4o-mini` with a dynamically assembled prompt that injects up to 10 past corrections (by frequency) and up to 30 glossary entries (by usage_count), capped at 1500 tokens. The combined `/process` endpoint chains Module 7 normalization → transcription → extraction in a single call. All endpoints require JWT authentication. No new database tables are introduced.

## Technical Context

**Language/Version**: Python 3.12+
**Primary Dependencies**: FastAPI 0.130+, openai v1.0.0+, SQLAlchemy 2.0+ async, psycopg 3
**Storage**: PostgreSQL 16 — reads from existing `corrections` and `entity_glossary` tables; no writes from this module
**Testing**: pytest + pytest-asyncio + httpx (integration), pytest (unit); mock OpenAI client via `unittest.mock`
**Target Platform**: Linux server (Docker Compose python:3.12-slim with ffmpeg)
**Project Type**: Backend service (REST API endpoints added to existing FastAPI application)
**Performance Goals**: AI processing (transcription + extraction) < 10 seconds end-to-end (SC-001)
**Constraints**: Token budget 1500 max for context injection; single retry for malformed JSON; exponential backoff for rate limits; JWT required on all endpoints
**Scale/Scope**: Per-field-agent usage, same rate-limiting infrastructure as Module 7 (slowapi, 10 req/min per user)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | This Module's Compliance |
|-----------|-------------|--------------------------|
| **I — Offline-First** | Data capture must work offline | ✅ AI processing is a backend concern; offline queuing is Module 10's responsibility. This module exposes sync endpoints only. |
| **II — Human-in-the-Loop** | AI output must NOT be auto-committed | ✅ Endpoints return structured data only; no database writes of expense records. Review/commit is Module 9. |
| **III — Self-Learning AI** | Top 10 corrections + top 30 glossary injected; 1500-token cap | ✅ `build_extraction_prompt()` in `ai_service.py` implements this exactly per FR-005/006/007. |
| **IV — Bilingual UX** | Arabic transcription; Egyptian dialect hint | ✅ `language="ar"` with system prompt hint for Egyptian Arabic (FR-001). UI language does not affect backend transcription language. |
| **V — Audio Format Safety** | All audio normalized before transcription | ✅ Direct transcription endpoint requires pre-normalized WAV (caller responsibility, per spec assumptions). Combined `/process` endpoint invokes Module 7 normalization internally before transcribing. |
| **VII — PIN Auth Security** | All endpoints require valid JWT | ✅ All three endpoints use `get_current_employee` dependency (FR-010). |
| **VIII — Strict Tech Stack** | OpenAI gpt-4o-mini-transcribe + gpt-4o-mini; OpenAI Python SDK v1.0.0+ | ✅ Mandated by constitution; no alternatives considered. |

**Gate Result**: PASS — no violations.

## Project Structure

### Documentation (this feature)

```text
specs/008-ai-transcription-extraction/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── ai-endpoints.md  # API contract for transcribe/extract/process
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code

```text
backend/
├── app/
│   ├── routers/
│   │   └── ai.py                  # NEW: POST /api/ai/transcribe, /extract, /process
│   ├── services/
│   │   └── ai_service.py          # NEW: transcribe(), extract(), process(), build_extraction_prompt()
│   ├── repositories/
│   │   └── context_repo.py        # NEW: get_top_corrections(), get_top_glossary_entries()
│   ├── schemas/
│   │   └── ai.py                  # NEW: TranscribeResponse, ExtractRequest, ExtractionResult, ProcessResponse
│   ├── config.py                  # MODIFY: add openai_api_key field
│   └── main.py                    # MODIFY: register ai router
├── requirements.txt               # MODIFY: add openai>=1.0.0
└── tests/
    ├── unit/
    │   ├── test_ai_service.py      # NEW: prompt builder, token budget, retry logic
    │   └── test_context_repo.py   # NEW: query logic unit tests
    └── integration/
        ├── test_ai_transcribe.py  # NEW: auth, file validation, mocked OpenAI
        ├── test_ai_extract.py     # NEW: extraction + context injection + retry
        └── test_ai_process.py    # NEW: combined flow, partial failure cases
```

**Structure Decision**: Follows the existing layered architecture (routers → services → repositories). New `context_repo.py` is introduced to isolate the DB read-queries for corrections and glossary context from the AI service logic.

## Complexity Tracking

> No constitution violations requiring justification.
