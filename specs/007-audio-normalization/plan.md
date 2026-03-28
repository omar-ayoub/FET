# Implementation Plan: Audio Normalization Service

**Branch**: `007-audio-normalization` | **Date**: 2026-03-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/007-audio-normalization/spec.md`

## Summary

Implement a JWT-protected `POST /api/audio/normalize` endpoint that accepts multipart audio uploads of any MIME type, validates and converts them to 16kHz mono WAV via ffmpeg, and returns the normalized binary. This fulfils Constitution Principle V (Audio Format Safety) — the mandatory normalization step that prevents the known Safari/OpenAI truncation bug. The service adds `ffmpeg` to the Docker container, an async conversion pipeline, in-process per-user rate limiting (10 req/min), structured observability logging, and a 30-second subprocess timeout. No new database tables are required; this is a pure service-layer addition on top of Module 2 (backend) and Module 3 (auth).

## Technical Context

**Language/Version**: Python 3.12
**Primary Dependencies**: FastAPI 0.130+, Pydantic V2, structlog, python-jose, slowapi (rate limiting), asyncio (subprocess)
**Storage**: Temporary files only (`tempfile.mkstemp`) — no database writes, no persistent file storage
**Testing**: pytest, pytest-asyncio, httpx
**Target Platform**: Linux container (python:3.12-slim + ffmpeg via apt-get)
**Project Type**: Web service (backend API module)
**Performance Goals**: Conversion of ≤ 2-minute audio in < 10 seconds; all validation rejections in < 100ms
**Constraints**: 30s hard subprocess timeout; 25MB upload limit; 10 req/min per authenticated user (in-process)
**Scale/Scope**: Single-container deployment; in-process rate limiting (Redis not required for v1)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Status |
|-----------|-------------|--------|
| **V — Audio Format Safety (NON-NEGOTIABLE)** | Backend MUST normalize ALL audio through ffmpeg to 16kHz mono WAV before sending to OpenAI | ✅ This module IS the implementation of Principle V |
| **VII — PIN Authentication Security** | All API endpoints MUST require a valid JWT | ✅ `get_current_employee` dependency reused from Module 3 |
| **VIII — Strict Tech Stack** | Python 3.12+, FastAPI 0.130+, Pydantic V2 only, Docker python:3.12-slim, ffmpeg in backend container | ✅ All constraints respected; `slowapi` added as a minor dependency |
| **I — Offline-First** | Backend services must not block offline capability | ✅ Not applicable — this is a backend-only service |
| **IV — Bilingual UX** | All UI text via i18n | ✅ Not applicable — backend API only; error codes returned, not display strings |

No violations. No Complexity Tracking entries required.

## Project Structure

### Documentation (this feature)

```text
specs/007-audio-normalization/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── audio-normalize-endpoint.md
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
backend/
├── Dockerfile                                  # Updated: apt-get install -y ffmpeg
├── requirements.txt                            # Updated: slowapi
├── app/
│   ├── main.py                                 # Updated: include audio router
│   ├── routers/
│   │   └── audio.py                            # New: POST /api/audio/normalize
│   ├── services/
│   │   └── audio.py                            # New: NormalizationService (ffmpeg subprocess)
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── audio.py                            # New: NormalizationErrorResponse, HealthFfmpegStatus
│   └── dependencies/
│       └── rate_limit.py                       # New: per-user rate limit dependency
└── tests/
    ├── unit/
    │   └── test_audio_service.py               # New: NormalizationService unit tests
    └── integration/
        └── test_audio_endpoint.py              # New: full endpoint integration tests
```

**Structure Decision**: Extends the existing layered architecture (routers → services → no repositories needed). No new repository layer since there is no database access in this module. Schemas are split into a dedicated `audio.py` module following the existing `schemas/auth.py` pattern.

## Phase 0: Research

**Output**: [research.md](research.md)

### Research Tasks

1. **asyncio subprocess vs ThreadPoolExecutor for ffmpeg** — resolved in favor of `asyncio.create_subprocess_exec` with `asyncio.wait_for` for timeout.
2. **Rate limiting in FastAPI without Redis** — resolved in favor of `slowapi` with in-memory storage.
3. **Temporary file handling patterns in async Python** — `tempfile.mkstemp` with `finally` cleanup.
4. **ffmpeg stream validation (pre-flight probe)** — `-v error -i input -f null -` pattern.
5. **ffmpeg Docker installation in python:3.12-slim** — `apt-get install -y --no-install-recommends ffmpeg`.

## Phase 1: Design & Contracts

**Prerequisites**: research.md complete

### Data Flow

See [data-model.md](data-model.md) for the full entity and data flow specification.

### API Contract

See [contracts/audio-normalize-endpoint.md](contracts/audio-normalize-endpoint.md) for the full HTTP contract.

### Quickstart

See [quickstart.md](quickstart.md) for developer setup and manual testing guide.

## Implementation Steps

### Step 1 — Dockerfile: Install ffmpeg

Add `ffmpeg` to the `python:3.12-slim` image via `apt-get`. Must be placed before the `COPY` instructions to maximize Docker layer cache reuse.

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && \
    rm -rf /var/lib/apt/lists/*
```

### Step 2 — requirements.txt: Add slowapi

Add `slowapi==0.1.9` (or latest compatible) to `requirements.txt`.

### Step 3 — schemas/audio.py: Pydantic V2 schemas

Define:
- `NormalizationErrorResponse(BaseModel)` — `error_code: str`, `detail: str`, `ffmpeg_stderr: str | None`
- `FfmpegHealthStatus(BaseModel)` — `status: Literal["available", "unavailable"]`, `version: str | None`

### Step 4 — dependencies/rate_limit.py: Per-user rate limiter

Implement `RateLimiter` using `slowapi.Limiter` with `key_func` based on `employee.id` from JWT. Register the limiter on the FastAPI app in `main.py`.

### Step 5 — services/audio.py: NormalizationService

Core service class with three async methods:
1. `validate_stream(input_path: str) -> None` — runs ffmpeg probe; raises on corrupt audio.
2. `convert_to_wav(input_path: str, output_path: str) -> None` — runs ffmpeg conversion with 30s timeout.
3. `check_ffmpeg() -> FfmpegHealthStatus` — runs `ffmpeg -version`; returns availability and version string.

All methods use `asyncio.create_subprocess_exec` and `asyncio.wait_for` for timeout enforcement.

### Step 6 — routers/audio.py: POST /api/audio/normalize

Router with:
- `@router.post("/api/audio/normalize")` — requires `get_current_employee` dependency.
- File size check: reject > 25MB before writing to disk.
- MIME type check: reject non-`audio/*` types.
- Write upload to `tempfile.mkstemp` input file.
- Call `NormalizationService.validate_stream()`.
- Call `NormalizationService.convert_to_wav()`.
- Return `FileResponse` (or `StreamingResponse`) with `Content-Type: audio/wav`, `Content-Disposition: attachment; filename="normalized.wav"`.
- `finally` block: delete both input and output temp files.
- Structured log entry via structlog on every request (success + failure).

### Step 7 — main.py: Register audio router + slowapi handler

- `app.include_router(audio.router)`
- Register slowapi `_rate_limit_exceeded_handler`

### Step 8 — health router: Extend with ffmpeg status

Extend `HealthResponse` schema and `HealthService.get_health_status()` to include `ffmpeg` field. Update `/health` endpoint to call `NormalizationService.check_ffmpeg()` and incorporate into status calculation (ffmpeg unavailable → `"degraded"`).

### Step 9 — Tests

**Unit tests** (`tests/unit/test_audio_service.py`):
- Mock subprocess to test timeout handling.
- Mock subprocess to test ffmpeg error propagation.
- Test `check_ffmpeg` returns correct status structure.

**Integration tests** (`tests/integration/test_audio_endpoint.py`):
- Submit valid webm/m4a → expect 200, `audio/wav` response, valid WAV headers.
- Submit PDF → expect 415.
- Submit > 25MB file → expect 413.
- Submit corrupt audio → expect 422.
- Submit without JWT → expect 401.
- Submit 11th request in 1 minute (same user) → expect 429.
- Call `/health` → ffmpeg field present and "available".
