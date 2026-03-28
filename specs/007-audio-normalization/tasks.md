# Tasks: Audio Normalization Service

**Input**: Design documents from `/specs/007-audio-normalization/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅

**Organization**: Tasks grouped by user story. Each story is independently implementable and testable.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story this task belongs to (US1, US2, US3)
- Exact file paths included in all descriptions

---

## Phase 1: Setup (Container & Dependencies)

**Purpose**: Add ffmpeg to the Docker container and slowapi to Python dependencies — required before any code can run.

- [X] T001 Update `backend/Dockerfile` — add `RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*` before the `COPY requirements.txt` line to maximize layer cache
- [X] T002 Add `slowapi==0.1.9` to `backend/requirements.txt`
- [ ] T003 Rebuild Docker image and verify: `docker compose build api && docker compose exec api ffmpeg -version` (requires Docker)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Pydantic V2 schemas and rate limiter infrastructure that all three user stories depend on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 [P] Create `backend/app/schemas/__init__.py` (empty) and `backend/app/schemas/audio.py` — define `NormalizationErrorResponse` (fields: `error_code: Literal[...]`, `detail: str`, `ffmpeg_stderr: str | None = None`) and `FfmpegHealthStatus` (fields: `status: Literal["available", "unavailable"]`, `version: str | None = None`) using Pydantic V2 `BaseModel` + `ConfigDict`
- [X] T005 [P] Create `backend/app/dependencies/rate_limit.py` — instantiate `slowapi.Limiter` with a custom `key_func` that returns `str(employee.id)` from the authenticated employee; export as `limiter`
- [X] T006 Register `limiter` on the FastAPI app in `backend/app/main.py` — set `app.state.limiter = limiter` and add `app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)` that returns a structured `NormalizationErrorResponse` JSON with `error_code="RATE_LIMIT_EXCEEDED"`

**Checkpoint**: Schemas importable, rate limiter registered on app — user story phases can now begin.

---

## Phase 3: User Story 1 — Submit Audio for Transcription-Ready Normalization (Priority: P1) 🎯 MVP

**Goal**: Accept any audio format via authenticated multipart upload and return a 16kHz mono WAV binary.

**Independent Test**: `POST /api/audio/normalize` with a valid JWT and a `.m4a` file returns HTTP 200, `Content-Type: audio/wav`, and a WAV file with `sample_rate=16000`, `channels=1`, `codec=pcm_s16le`.

### Tests for User Story 1

> Write these tests FIRST — they must FAIL before implementation begins.

- [X] T007 [P] [US1] Create `backend/tests/unit/test_audio_service.py` — write unit tests for `NormalizationService`: (a) mock subprocess to simulate successful conversion and assert output path written; (b) mock subprocess to simulate `TimeoutError` and assert `asyncio.TimeoutError` raised; (c) mock subprocess non-zero exit code and assert `CONVERSION_FAILED` error raised; (d) mock `ffmpeg -version` success and assert `FfmpegHealthStatus(status="available")` returned
- [X] T008 [P] [US1] Create `backend/tests/integration/test_audio_normalize_happy.py` — write integration tests for the happy path: (a) upload a valid webm file with JWT → assert HTTP 200, `Content-Type: audio/wav`, WAV headers valid; (b) upload an mp3 file → same assertions; (c) assert `Content-Disposition: attachment; filename="normalized.wav"` present; (d) assert no temp files remain in `/tmp` after request

### Implementation for User Story 1

- [X] T009 [US1] Create `backend/app/services/audio.py` — implement `NormalizationService` class with three async methods: `validate_stream(input_path: str) -> None` (runs `ffmpeg -v error -i <path> -f null -` via `asyncio.create_subprocess_exec`, raises `CorruptAudioError` on non-zero exit); `convert_to_wav(input_path: str, output_path: str) -> None` (runs `ffmpeg -v error -y -i <in> -ar 16000 -ac 1 -acodec pcm_s16le <out>` wrapped in `asyncio.wait_for(..., timeout=30.0)`, raises `ConversionTimeoutError` on timeout, `ConversionFailedError` on non-zero exit); `check_ffmpeg() -> FfmpegHealthStatus` (runs `ffmpeg -version`, returns `FfmpegHealthStatus` with parsed version string or `status="unavailable"` on exception)
- [X] T010 [US1] Create `backend/app/routers/audio.py` — implement `POST /api/audio/normalize` with: `get_current_employee` dependency for JWT auth; `@limiter.limit("10/minute")` decorator; write upload bytes to `tempfile.mkstemp(suffix=".audio")` input file; create output path via `tempfile.mkstemp(suffix=".wav")`; call `NormalizationService().validate_stream(in_path)` then `NormalizationService().convert_to_wav(in_path, out_path)`; read output bytes; return `Response(content=wav_bytes, media_type="audio/wav", headers={"Content-Disposition": 'attachment; filename="normalized.wav"'})`; wrap entire processing block in `try/finally` to `os.unlink` both temp files
- [X] T011 [US1] Add structured logging to `backend/app/routers/audio.py` — emit `structlog` event `"audio_normalized"` on success with fields `employee_id`, `input_mime_type`, `input_size_bytes`, `conversion_duration_ms`, `output_size_bytes`; emit `"audio_normalization_failed"` on error with `employee_id`, `input_mime_type`, `input_size_bytes`, `error_code`, `ffmpeg_stderr` (truncated to 500 chars)
- [X] T012 [US1] Register audio router in `backend/app/main.py` — `from app.routers import audio` and `app.include_router(audio.router, prefix="/api", tags=["audio"])`

**Checkpoint**: `POST /api/audio/normalize` accepts valid audio with JWT and returns 16kHz mono WAV. Run: `docker compose exec api pytest tests/unit/test_audio_service.py tests/integration/test_audio_normalize_happy.py -v`

---

## Phase 4: User Story 2 — Reject Invalid or Oversized Files (Priority: P2)

**Goal**: All invalid inputs (wrong MIME, oversized, corrupt, rate-exceeded) are rejected with structured errors before conversion begins.

**Independent Test**: Submit PDF → HTTP 415; submit >25MB binary → HTTP 413; submit corrupt audio → HTTP 422; submit 11th request in 1 minute → HTTP 429. Each returns `{"error_code": "...", "detail": "..."}`.

### Tests for User Story 2

> Write these tests FIRST — they must FAIL before implementation begins.

- [X] T013 [P] [US2] Create `backend/tests/integration/test_audio_normalize_errors.py` — write integration tests for all rejection paths: (a) POST with `application/pdf` file → HTTP 415, `error_code="UNSUPPORTED_FORMAT"`; (b) POST with 26MB binary → HTTP 413, `error_code="FILE_TOO_LARGE"`; (c) POST with corrupt bytes + `Content-Type: audio/wav` → HTTP 422, `error_code="CORRUPT_AUDIO"`; (d) POST without `Authorization` header → HTTP 401; (e) POST exceeding rate limit (11th request same user, same minute) → HTTP 429, `error_code="RATE_LIMIT_EXCEEDED"`

### Implementation for User Story 2

- [X] T014 [US2] Add MIME type validation to `backend/app/routers/audio.py` — before writing temp file, check `file.content_type.startswith("audio/")` (or `"application/octet-stream"` fallback sniff); raise `HTTPException(status_code=415)` with `NormalizationErrorResponse(error_code="UNSUPPORTED_FORMAT", detail=...)`
- [X] T015 [US2] Add file size validation to `backend/app/routers/audio.py` — read upload in chunks, counting bytes; reject with `HTTPException(status_code=413)` and `NormalizationErrorResponse(error_code="FILE_TOO_LARGE", detail=f"Received {size} bytes, limit is 26,214,400")` if total exceeds 25MB; stop reading immediately on breach (do not buffer the full file)
- [X] T016 [US2] Add structured error handlers for `NormalizationService` exceptions in `backend/app/routers/audio.py` — map `CorruptAudioError` → HTTP 422 `CORRUPT_AUDIO`; `ConversionFailedError` → HTTP 502 `CONVERSION_FAILED` (include `ffmpeg_stderr`); `ConversionTimeoutError` → HTTP 504 `CONVERSION_TIMEOUT`

**Checkpoint**: All validation paths return structured errors. Run: `docker compose exec api pytest tests/integration/test_audio_normalize_errors.py -v`

---

## Phase 5: User Story 3 — Service Health Including ffmpeg Availability (Priority: P3)

**Goal**: `GET /health` response includes an `ffmpeg` sub-object with `status` and `version`, and overall health degrades to `"degraded"` when ffmpeg is unavailable.

**Independent Test**: `GET /health` returns `{"ffmpeg": {"status": "available", "version": "ffmpeg version ..."}, ...}`. Health response schema validates against the updated contract.

### Tests for User Story 3

> Write these tests FIRST — they must FAIL before implementation begins.

- [X] T017 [P] [US3] Create `backend/tests/integration/test_health_ffmpeg.py` — write integration tests: (a) `GET /health` → response includes `"ffmpeg"` key with `status="available"` and non-null `version`; (b) mock `NormalizationService.check_ffmpeg()` returning `unavailable` → overall `status="degraded"`, HTTP 200 still returned; (c) verify `HealthResponse` schema validates against `contracts/audio-normalize-endpoint.md` contract
- [X] T018 [P] [US3] Update `backend/app/routers/health.py` — import `FfmpegHealthStatus` from `app.schemas.audio`; add `ffmpeg: FfmpegHealthStatus` field to `HealthResponse` Pydantic model
- [X] T019 [US3] Update `backend/app/services/health.py` — import `NormalizationService` from `app.services.audio`; in `get_health_status()`, call `await NormalizationService().check_ffmpeg()` (or equivalent sync probe); add result to returned dict; update `app_status` logic: if both `db_status == "connected"` and `ffmpeg.status == "available"` → `"healthy"`; if either is degraded → `"degraded"`; if both fail → `"unhealthy"`

**Checkpoint**: `GET /health` includes ffmpeg status. Run: `docker compose exec api pytest tests/integration/test_health_ffmpeg.py -v`

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end validation, documentation, and cleanup.

- [ ] T020 [P] Run all tests in sequence and confirm all pass: `docker compose exec api pytest -v --tb=short` (requires Docker)
- [ ] T021 [P] Execute all steps in `specs/007-audio-normalization/quickstart.md` manually against the running container — verify each command produces the documented output (requires Docker)
- [X] T022 Update `CLAUDE.md` — add Module 7 to the completed modules list with key details: `slowapi` rate limiting, `asyncio.create_subprocess_exec` for ffmpeg, `/api/audio/normalize` endpoint, updated `/health` with ffmpeg status

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — **blocks all user stories**
- **US1 (Phase 3)**: Depends on Phase 2 — no dependency on US2 or US3
- **US2 (Phase 4)**: Depends on Phase 2 + T010 (router must exist before adding validation to it)
- **US3 (Phase 5)**: Depends on Phase 2 + T009 (`NormalizationService.check_ffmpeg()` must exist)
- **Polish (Phase 6)**: Depends on all three user story phases complete

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — no dependency on US2/US3
- **US2 (P2)**: Depends on US1's router (T010) existing — extends it with validation
- **US3 (P3)**: Depends on US1's `NormalizationService` (T009) — extends health to call `check_ffmpeg()`

### Within Each User Story

- Tests (T007/T008, T013, T017) written and confirmed FAILING before implementation
- Service layer (T009) before router layer (T010)
- Router implementation before logging additions (T011)
- Router must be registered (T012) for integration tests to pass

### Parallel Opportunities

- T004 and T005 in Phase 2 are fully parallel (different files)
- T007 and T008 in Phase 3 are fully parallel (different test files)
- T013 in Phase 4 can be written in parallel with T014–T016 (test file vs. implementation)
- T017 in Phase 5 can be written in parallel with T018 (different files)
- T018 and T019 in Phase 5 partially parallel (T019 imports T018's schema, but file editing can be sequential and fast)
- T020 and T021 in Phase 6 are fully parallel

---

## Parallel Example: User Story 1

```bash
# Write tests and implement service in parallel (different files):
Task T007: "Unit tests for NormalizationService in backend/tests/unit/test_audio_service.py"
Task T008: "Integration tests (happy path) in backend/tests/integration/test_audio_normalize_happy.py"

# Then implement service layer:
Task T009: "NormalizationService in backend/app/services/audio.py"

# Then implement router + logging in sequence:
Task T010 → T011 → T012
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T003)
2. Complete Phase 2: Foundational (T004–T006) — CRITICAL, blocks everything
3. Complete Phase 3: User Story 1 (T007–T012)
4. **STOP and VALIDATE**: `docker compose exec api pytest tests/unit/test_audio_service.py tests/integration/test_audio_normalize_happy.py -v`
5. Confirm `curl -X POST /api/audio/normalize` with an m4a file returns a valid WAV

### Incremental Delivery

1. Phase 1 + 2 → Container has ffmpeg, app has schemas and rate limiter
2. Phase 3 (US1) → Core normalization works end-to-end (**MVP**)
3. Phase 4 (US2) → Input validation hardened; service production-safe
4. Phase 5 (US3) → Health endpoint complete; monitoring-ready
5. Phase 6 → All tests green, quickstart validated

---

## Notes

- `[P]` tasks touch different files — safe to parallelize within the same phase
- US2 extends the router created in US1 — do not start US2 implementation (T014–T016) until T010 is complete
- The `finally` block for temp file cleanup (T010) is critical — all error paths must flow through it
- Rate limit tests (T013e) require a fresh authenticated user per test run or a 1-minute wait; use `mock.patch` on the limiter's storage to reset state between tests
- Commit after each phase checkpoint to preserve incremental progress
