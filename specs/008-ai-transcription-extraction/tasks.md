# Tasks: AI Transcription & Extraction Pipeline

**Input**: Design documents from `/specs/008-ai-transcription-extraction/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ai-endpoints.md ✅

**Tests**: Included — all three new endpoints require integration + unit test coverage consistent with existing backend test patterns.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install dependency, extend config, create file skeletons so all phases can proceed.

- [ ] T001 Add `openai>=1.0.0` to `backend/requirements.txt`
- [ ] T002 Add `openai_api_key`, `openai_max_retries` (default 3), and `ai_max_file_size_mb` (default 25) fields to `Settings` in `backend/app/config.py`
- [ ] T003 [P] Create `backend/app/schemas/ai.py` with Pydantic V2 schemas: `TranscribeResponse`, `ExtractRequest`, `ExtractionResult` (with category `Literal` constraint), `ProcessResponse`
- [ ] T004 [P] Create `backend/app/repositories/context_repo.py` with empty async function stubs: `get_top_corrections()`, `get_top_glossary_entries()`
- [ ] T005 [P] Create `backend/app/services/ai_service.py` with empty async function stubs: `transcribe()`, `extract()`, `process()`, `build_extraction_prompt()`
- [ ] T006 Create `backend/app/routers/ai.py` with FastAPI `APIRouter(prefix="/api/ai")` skeleton (no endpoints yet) and register it in `backend/app/main.py`

**Checkpoint**: All new files exist, imports resolve, `docker compose build` succeeds, `/openapi.json` returns 200.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: OpenAI async client initialization — shared by all three endpoints.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T007 Add OpenAI `AsyncOpenAI` client instantiation (using `settings.openai_api_key` and `settings.openai_max_retries`) to `backend/app/services/ai_service.py` — expose as module-level `_openai_client` for reuse across all service functions
- [ ] T008 Define `ALLOWED_CATEGORIES` constant and `map_category(raw: str) -> str` helper in `backend/app/services/ai_service.py` — exact match first, case-insensitive fallback, default to `"Other"` (FR-003)
- [ ] T009 Define `estimate_tokens(text: str) -> int` helper (`max(1, len(text) // 4)`) in `backend/app/services/ai_service.py` (research decision §3)

**Checkpoint**: `docker compose exec api python -c "from app.services import ai_service"` succeeds without errors.

---

## Phase 3: User Story 1 — Voice Recording Transcribed to Arabic Text (Priority: P1) 🎯 MVP

**Goal**: POST `/api/ai/transcribe` accepts a pre-normalized WAV file and returns a raw Arabic transcription string.

**Independent Test**: POST a known Arabic WAV clip with a valid JWT → response contains `{"transcription": "<arabic text>"}`. POST without JWT → 401. POST with file > 25 MB → 413.

### Implementation

- [ ] T010 [US1] Implement `transcribe(file_bytes: bytes, filename: str) -> str` in `backend/app/services/ai_service.py` — call `_openai_client.audio.transcriptions.create(model="gpt-4o-mini-transcribe", file=(filename, file_bytes), language="ar", prompt="<Egyptian Arabic dialect hint>")`, return transcription string; surface `openai.RateLimitError` as HTTP 429, `openai.APIError` as HTTP 503
- [ ] T011 [US1] Implement `POST /api/ai/transcribe` endpoint in `backend/app/routers/ai.py` — accept `file: UploadFile`, validate size ≤ `settings.ai_max_file_size_mb` MB (return 413 if exceeded), read bytes, call `ai_service.transcribe()`, return `TranscribeResponse`; require `get_current_employee` dependency (FR-010)
- [ ] T012 [P] [US1] Write unit tests for `transcribe()` in `backend/tests/unit/test_ai_service.py` — mock `_openai_client.audio.transcriptions.create`; assert correct model/language params, assert 429 raised on `RateLimitError`, assert 503 raised on `APIError`
- [ ] T013 [P] [US1] Write integration tests for `POST /api/ai/transcribe` in `backend/tests/integration/test_ai_transcribe.py` — mock OpenAI client at service layer; test: 200 with valid JWT + WAV bytes, 401 without JWT, 413 with oversized file, 400 with empty file

**Checkpoint**: `pytest tests/unit/test_ai_service.py tests/integration/test_ai_transcribe.py` passes. US1 independently functional.

---

## Phase 4: User Story 2 — Arabic Transcription Structured into Expense Fields (Priority: P1) 🎯 MVP

**Goal**: POST `/api/ai/extract` accepts an Arabic transcription string and returns a structured expense object with amount, vendor, category, project, notes.

**Independent Test**: POST `{"transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"}` with valid JWT → `{"amount": 35.0, "vendor": "...", "category": "Food & Beverage", "project": null, "notes": null}`. POST with invalid AI response → re-prompt attempted. POST empty transcription → 400.

### Implementation

- [ ] T014 [US2] Implement base `extract(transcription: str, db: AsyncSession) -> ExtractionResult` in `backend/app/services/ai_service.py` (without context injection yet — empty corrections/glossary lists) — call `_openai_client.chat.completions.create(model="gpt-4o-mini", response_format={"type": "json_object"}, messages=[...])`, parse JSON, validate required fields (`amount`, `vendor`, `category`); on missing required fields re-prompt once with amended system message; apply `map_category()` on result; raise HTTP 422 if second attempt also invalid (FR-008)
- [ ] T015 [US2] Implement the base extraction prompt assembly in `build_extraction_prompt(transcription: str, corrections: list, glossary: list) -> list[dict]` in `backend/app/services/ai_service.py` — return `messages` list with system + user content; omit PAST CORRECTIONS / KNOWN ENTITIES sections when input lists are empty (edge case from spec)
- [ ] T016 [US2] Implement `POST /api/ai/extract` endpoint in `backend/app/routers/ai.py` — accept `ExtractRequest` body, validate non-empty `transcription`, call `ai_service.extract()`, return `ExtractionResult`; require `get_current_employee` dependency
- [ ] T017 [P] [US2] Write unit tests for `extract()` and `build_extraction_prompt()` in `backend/tests/unit/test_ai_service.py` — mock `_openai_client.chat.completions.create`; assert: correct JSON parsed, `map_category` applied, re-prompt triggered on first bad JSON, HTTP 422 after two bad responses, empty corrections/glossary produces valid prompt
- [ ] T018 [P] [US2] Write integration tests for `POST /api/ai/extract` in `backend/tests/integration/test_ai_extract.py` — mock OpenAI client; test: 200 full response with all fields, 200 with null project/notes, 400 on empty transcription, 401 without JWT, 422 after double bad AI response

**Checkpoint**: `pytest tests/unit/test_ai_service.py tests/integration/test_ai_extract.py` passes. US1 + US2 form a working pipeline — transcribe then extract via two separate calls.

---

## Phase 5: User Story 3 — Context-Aware Extraction Using Past Corrections and Glossary (Priority: P2)

**Goal**: Extraction calls dynamically inject top-10 corrections and top-30 glossary entries into the AI prompt, capped at 1500 tokens. Empty tables cause no errors.

**Independent Test**: Seed corrections and glossary rows in the test database → extraction response reflects context (vendor name resolved). Exceed 1500-token equivalent data → truncation prevents budget overflow. Empty tables → extraction proceeds normally.

### Implementation

- [ ] T019 [US3] Implement `get_top_corrections(db: AsyncSession) -> list[CorrectionEntry]` in `backend/app/repositories/context_repo.py` — execute `SELECT field_name, ai_value, human_value, COUNT(*) AS frequency FROM corrections GROUP BY field_name, ai_value, human_value ORDER BY frequency DESC LIMIT 10`; return dataclass list (or TypedDict); return empty list when table has no rows
- [ ] T020 [P] [US3] Implement `get_top_glossary_entries(db: AsyncSession) -> list[GlossaryEntry]` in `backend/app/repositories/context_repo.py` — execute `SELECT field_name, canonical_value, aliases FROM entity_glossary WHERE is_active = true ORDER BY usage_count DESC LIMIT 30`; return dataclass list; return empty list when table is empty
- [ ] T021 [US3] Implement token-budget truncation in `build_extraction_prompt()` in `backend/app/services/ai_service.py` — after receiving corrections + glossary lists, sort ascending by frequency/usage_count, remove lowest-frequency entries until total estimated tokens ≤ 1500; then build PAST CORRECTIONS and KNOWN ENTITIES sections (research decision §3)
- [ ] T022 [US3] Wire context injection into `extract()` in `backend/app/services/ai_service.py` — call `context_repo.get_top_corrections(db)` and `context_repo.get_top_glossary_entries(db)` before building the prompt; pass results to `build_extraction_prompt()`
- [ ] T023 [P] [US3] Write unit tests for prompt token budget in `backend/tests/unit/test_ai_service.py` — assert: token budget never exceeded across 100 test cases with varying data sizes, lowest-frequency entries truncated first, empty inputs produce valid prompt (SC-004)
- [ ] T024 [P] [US3] Write unit tests for `context_repo` in `backend/tests/unit/test_context_repo.py` — mock `AsyncSession`; assert correct SQL query structure, LIMIT 10 / LIMIT 30 enforced, empty result returns empty list
- [ ] T025 [US3] Write integration tests for context injection in `backend/tests/integration/test_ai_extract.py` — seed corrections and glossary in test DB; assert: top-10 corrections appear in mocked prompt call args, top-30 glossary entries appear, budget truncation works when seeded data exceeds 1500 tokens (SC-004)

**Checkpoint**: `pytest tests/unit/test_context_repo.py` + `pytest tests/integration/test_ai_extract.py -k context` passes. Context injection verified end-to-end.

---

## Phase 6: User Story 4 — One-Shot Voice-to-Expense Processing (Priority: P2)

**Goal**: POST `/api/ai/process` normalizes raw audio, transcribes it, extracts structured data, and returns both in one call. Partial failures preserve the transcription.

**Independent Test**: POST any audio format → `ProcessResponse` with both `transcription` and `expense` populated. POST corrupt audio → 400 without calling AI. POST audio where extraction fails → HTTP 200 with `transcription` set and `expense: null` + `extraction_error` set (FR-011, SC-006).

### Implementation

- [ ] T026 [US4] Implement `process(file_bytes: bytes, filename: str, db: AsyncSession) -> ProcessResponse` in `backend/app/services/ai_service.py` — call `audio_service.normalize(file_bytes, filename)` (Module 7); on normalization failure raise HTTP 400; call `transcribe()`; then call `extract()` wrapped in try/except — on extraction failure populate `extraction_error` and set `expense=None`, return HTTP 200 (FR-011); on full success return complete `ProcessResponse`
- [ ] T027 [US4] Implement `POST /api/ai/process` endpoint in `backend/app/routers/ai.py` — accept `file: UploadFile`, validate size ≤ `settings.ai_max_file_size_mb` MB (413 if exceeded), call `ai_service.process()`, return `ProcessResponse`; require `get_current_employee` dependency
- [ ] T028 [US4] Write integration tests for `POST /api/ai/process` in `backend/tests/integration/test_ai_process.py` — mock both `audio_service.normalize` and `_openai_client`; test: 200 full success, 400 on normalization failure (no AI calls made), 413 on oversized file, 401 without JWT, 200 with `expense: null` + `extraction_error` when extraction fails after retry (SC-006), 200 with `expense: null` when transcription succeeds but extraction returns bad JSON twice

**Checkpoint**: `pytest tests/integration/test_ai_process.py` passes. Full pipeline works end-to-end.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Auth enforcement verification, structured logging, and final validation.

- [ ] T029 [P] Verify all three endpoints reject unauthenticated requests — add/confirm 401 test cases in each integration test file (`test_ai_transcribe.py`, `test_ai_extract.py`, `test_ai_process.py`); assert SC-005: 100% rejection rate (FR-010)
- [ ] T030 [P] Add structured `structlog` log events in `backend/app/services/ai_service.py` for: transcription start/complete (with duration), extraction start/complete (with context token count), rate limit retry events, normalization failure in process
- [ ] T031 Run quickstart.md validation — execute all `curl` examples from `specs/008-ai-transcription-extraction/quickstart.md` against a running Docker Compose stack and confirm expected responses

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately; T003/T004/T005 can run in parallel
- **Foundational (Phase 2)**: Depends on Phase 1 (T002 must complete before T007) — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Phase 2; T012 and T013 can run in parallel after T010
- **US2 (Phase 4)**: Depends on Phase 2; T017 and T018 can run in parallel after T014/T015
- **US3 (Phase 5)**: Depends on Phase 4 (US2 extract() must exist before wiring context injection in T022); T019/T020/T023/T024 can run in parallel after T021
- **US4 (Phase 6)**: Depends on Phase 3 (transcribe), Phase 4 (extract), and Module 7 audio_service
- **Polish (Phase 7)**: Depends on all user story phases complete; T029/T030 can run in parallel

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — No dependencies on other stories
- **US2 (P1)**: Can start after Phase 2 — No dependencies on US1 (extract is independently callable)
- **US3 (P2)**: Depends on US2 (extends the extract function) — NOT independently startable
- **US4 (P2)**: Depends on US1 (transcribe) and US2 (extract) and Module 7 (normalize)

### Within Each User Story

- Schemas (Phase 1) before service stubs
- Service implementation before endpoint implementation
- Unit tests can be written in parallel with implementation (mock-based)
- Integration tests after endpoint implementation

### Parallel Opportunities

- T003, T004, T005 in Phase 1 — all different files
- T007, T008, T009 in Phase 2 — all within same file but non-dependent functions
- T012, T013 in Phase 3 — different test files
- T017, T018 in Phase 4 — different test files
- T019, T020, T023, T024 in Phase 5 — different files
- T029, T030 in Phase 7 — different concerns

---

## Parallel Example: User Story 2

```bash
# After T014 + T015 (extract() + build_extraction_prompt() implemented):
# These two test tasks can run in parallel:
Task T017: Unit tests for extract() in backend/tests/unit/test_ai_service.py
Task T018: Integration tests for POST /api/ai/extract in backend/tests/integration/test_ai_extract.py
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 Only — P1 complete)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: US1 — Transcription endpoint
4. Complete Phase 4: US2 — Extraction endpoint (no context injection)
5. **STOP and VALIDATE**: Both endpoints work independently, all P1 tests pass
6. Deploy/demo — working AI pipeline without context learning

### Incremental Delivery

1. Setup + Foundational → Infrastructure ready
2. US1 (transcribe) → Arabic speech to text ✓
3. US2 (extract) → Structured expense from text ✓ → **MVP deployable**
4. US3 (context injection) → Accuracy improves with usage ✓
5. US4 (combined /process) → Single-call mobile integration ✓
6. Polish → Production-ready

### Parallel Team Strategy

With two developers after Phase 2:
- Developer A: Phase 3 (US1 — transcription endpoint)
- Developer B: Phase 4 (US2 — extraction endpoint, base version)
- Both merge → Developer A: Phase 5 (US3 wires onto US2's extract)
- Developer B: Phase 6 (US4 composes US1 + US2 + Module 7)

---

## Notes

- [P] tasks = different files, no dependencies within that phase
- US3 is the only story that has a hard dependency on a prior story (US2) — all others depend only on Phase 2
- Category constraint enforcement (`map_category`) must be in place before any extraction endpoint is live
- OpenAI `max_retries` on the SDK client handles rate limit backoff automatically (research decision §4) — do not add application-level retry loops for this
- The re-prompt (T014) is application-level logic for structural invalidity, separate from SDK-level rate limit retry
- Verify tests fail before implementing in TDD tasks
- Commit after each checkpoint
