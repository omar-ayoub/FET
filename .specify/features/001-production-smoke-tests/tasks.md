# Tasks: Production Smoke Test Suite

**Feature**: 001-production-smoke-tests
**Generated**: 2026-05-03
**Spec**: [spec.md](./spec.md)
**Plan**: [impl-plan.md](./impl-plan.md)

---

## Phase 1: Setup

> Initialize directory structure, gitignore, and env example file.

- [x] T001 Create directory structure: `backend/tests/smoke/`, `backend/tests/smoke/fixtures/`, `backend/tests/smoke/results/`
- [x] T002 Add `backend/tests/smoke/results/.gitkeep` to track results directory
- [x] T003 Add `backend/tests/smoke/results/*.xml` to `.gitignore`
- [x] T004 Create `.env.smoke.example` at repo root with all required env var stubs and comments

---

## Phase 2: Foundational

> Shared conftest.py — must be complete before any test suite can run.

- [x] T005 Create `backend/tests/smoke/conftest.py` with:
  - `env_guard` autouse session fixture that validates `SMOKE_BASE_URL`, `SMOKE_EMPLOYEE_PIN`, `SMOKE_ADMIN_PIN`, `SMOKE_ADMIN_PASSWORD` are set and correctly formatted (HTTPS prefix, 4-digit PINs); fails loudly with a clear listing of missing/invalid vars
  - `smoke_base_url` fixture returning validated `SMOKE_BASE_URL`
  - `smoke_client` session-scoped fixture: `httpx.AsyncClient(base_url=smoke_base_url, timeout=30.0, follow_redirects=True)`
  - `employee_token` function-scoped fixture: calls `POST /auth/login` with `SMOKE_EMPLOYEE_PIN`, returns `access_token`
  - `employee_headers` fixture: returns `{"Authorization": "Bearer <employee_token>"}`
  - `admin_token` session-scoped fixture: calls `POST /admin/auth/login` with `SMOKE_ADMIN_PIN` + `SMOKE_ADMIN_PASSWORD`, returns `access_token`
  - `admin_headers` fixture: returns `{"Authorization": "Bearer <admin_token>"}`
  - `smoke_wav` fixture: returns `Path("backend/tests/smoke/fixtures/sample_ar.wav").read_bytes()`
- [x] T006 Generate and commit `backend/tests/smoke/fixtures/sample_ar.wav` — 2-second 16kHz mono WAV containing the Arabic phrase `"اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"` (used for audio normalization and AI tests)

---

## Phase 3: User Story 1 — Infrastructure Validation (FR-001, FR-002, FR-003, FR-004)

**Story goal**: Verify server reachability, TLS, database, ffmpeg, HTTP redirect, blocked internal tooling, and client config endpoint.

**Independent test criteria**: `test_infra.py` passes with only `SMOKE_BASE_URL` set (no auth required).

- [x] T007 [P] [US1] Create `backend/tests/smoke/test_infra.py`:
  - `test_health_returns_ok_with_db_and_ffmpeg`: `GET /health` → 200, assert `status == "ok"`, `db == true`, `ffmpeg == true`
  - `test_config_returns_all_expected_keys`: `GET /api/config/client` → 200, assert presence and non-null of `allowed_categories` (array ≥1), `camera_capture_enabled` (bool), `own_money_toggle_enabled` (bool), `max_recording_duration_seconds` (number >0), `sync_max_retries` (number >0), `auto_purge_days` (number >0)
  - `test_http_redirects_to_https`: plain HTTP GET to `http://omarahmedayoub.xyz/health` via a separate client without `follow_redirects`, assert redirect occurs and final URL is HTTPS
  - `test_swagger_docs_not_exposed`: `GET /docs` → status not 200 (expect 404 or 403)
  - `test_redoc_not_exposed`: `GET /redoc` → status not 200 (expect 404 or 403)

---

## Phase 4: User Story 2 — Authentication (FR-005, FR-006, FR-007)

**Story goal**: Verify valid PIN login returns token, token is accepted by verify, invalid PIN is rejected, and 5 failures with PIN `0000` trigger 429.

**Independent test criteria**: `test_auth.py` passes with `SMOKE_BASE_URL` + `SMOKE_EMPLOYEE_PIN` set.

- [x] T008 [P] [US2] Create `backend/tests/smoke/test_auth.py`:
  - `test_login_with_valid_pin_returns_token_and_employee_info`: `POST /auth/login` with `SMOKE_EMPLOYEE_PIN` → 200, assert `access_token` non-empty, `employee_id` > 0, `employee_name` non-empty
  - `test_token_is_accepted_by_verify_endpoint`: `GET /auth/verify` with `Authorization: Bearer <token>` → 200
  - `test_login_with_invalid_pin_returns_401`: `POST /auth/login` with `{"pin": "0000"}` → 401
  - `test_rate_limit_triggers_after_5_failures_with_nonexistent_pin`: loop 6× `POST /auth/login` with `{"pin": "0000"}`, assert at least one response is 429

---

## Phase 5: User Story 3 — Audio Normalization (FR-008)

**Story goal**: Verify valid WAV is normalized, empty file is rejected, oversized file is rejected, unauthenticated request is rejected.

**Independent test criteria**: `test_audio.py` passes with `SMOKE_BASE_URL` + `SMOKE_EMPLOYEE_PIN` set and WAV fixture present.

- [x] T009 [P] [US3] Create `backend/tests/smoke/test_audio.py`:
  - `test_normalize_valid_wav_returns_audio_bytes`: multipart `POST /api/audio/normalize` with `smoke_wav` + employee auth → 200, assert `Content-Type` is `audio/wav` or `application/octet-stream`, response body is non-empty bytes
  - `test_normalize_empty_file_returns_400`: multipart `POST /api/audio/normalize` with empty bytes + employee auth → 400
  - `test_normalize_oversized_file_returns_413`: multipart `POST /api/audio/normalize` with 26 MB random bytes + employee auth → 413
  - `test_normalize_without_jwt_returns_401`: multipart `POST /api/audio/normalize` with `smoke_wav`, no auth header → 401

---

## Phase 6: User Story 4 — AI Pipeline (FR-009, FR-010)

**Story goal**: Verify transcription returns non-empty Arabic text and full pipeline returns transcription + expense with amount and vendor. Suite is skipped unless `SMOKE_RUN_AI=true`.

**Independent test criteria**: `test_ai.py` is skipped cleanly when `SMOKE_RUN_AI` is unset; passes end-to-end when set with valid OpenAI key in production.

- [x] T010 [P] [US4] Create `backend/tests/smoke/test_ai.py`:
  - Module-level skip: `pytestmark = pytest.mark.skipif(os.getenv("SMOKE_RUN_AI", "").lower() != "true", reason="SMOKE_RUN_AI not set")`
  - `test_transcribe_returns_nonempty_arabic_text`: multipart `POST /api/ai/transcribe` with `smoke_wav` + employee auth → 200, assert `transcription` is non-empty string
  - `test_process_returns_transcription_and_expense_with_amount_and_vendor`: multipart `POST /api/ai/process` with `smoke_wav` + employee auth → 200, assert `transcription` non-empty, `expense.amount` > 0, `expense.vendor` non-empty string, `extraction_error` is null
  - `test_transcribe_without_jwt_returns_401`: multipart `POST /api/ai/transcribe` with `smoke_wav`, no auth → 401

---

## Phase 7: User Story 5 — Expense CRUD + Teardown (FR-011, FR-012, FR-019)

**Story goal**: Verify expense creation returns UUID, duplicate UUID is rejected, expense update is reflected, and teardown via admin delete runs in a `finally` block with no orphaned records.

**Independent test criteria**: `test_expenses.py` creates exactly 1 expense per run and deletes it in teardown regardless of pass/fail.

- [x] T011 [US5] Create `backend/tests/smoke/test_expenses.py`:
  - Module-level `test_expense_uuid = str(uuid.uuid4())` generated once per module load
  - `test_create_expense_returns_device_uuid`: multipart `POST /api/expenses` with `smoke_wav` as `audio_file` and JSON metadata `{"device_uuid": test_expense_uuid, "amount": 35.0, "vendor": "smoke-test-vendor", "currency": "EGP", "category": "Other"}` + employee auth → 201, assert response `device_uuid == test_expense_uuid`; teardown in `finally` via `DELETE /admin/expenses/{test_expense_uuid}` with admin auth → 200 or 204
  - `test_duplicate_device_uuid_returns_409`: same multipart `POST /api/expenses` with same `test_expense_uuid` → 409; teardown same `finally` block
  - `test_update_expense_vendor_reflects_in_response`: `PUT /api/expenses/{test_expense_uuid}` with `{"vendor": "smoke-test-vendor-updated"}` + employee auth → 200, assert `vendor == "smoke-test-vendor-updated"`; teardown same `finally` block
  - Each test function wraps its assertions in `try/finally` to guarantee teardown

---

## Phase 8: User Story 6 — Corrections & Glossary Sync (FR-013, FR-014)

**Story goal**: Verify corrections batch and glossary sync endpoints accept valid payloads and return 200.

**Independent test criteria**: `test_corrections.py` requires only `SMOKE_EMPLOYEE_PIN`; no teardown needed (additive, low-volume records).

- [x] T012 [P] [US6] Create `backend/tests/smoke/test_corrections.py`:
  - `test_batch_corrections_returns_200`: `POST /api/corrections/batch` with `[{"device_uuid": str(uuid4()), "field_name": "vendor", "ai_value": "smoke-ai-vendor", "human_value": "smoke-human-vendor"}]` + employee auth → 200
  - `test_glossary_sync_returns_200`: `POST /api/glossary/sync` with `[{"field_name": "vendor", "canonical_value": f"smoke-canonical-{uuid4()}", "aliases": ["smoke-alias-1"]}]` + employee auth → 200

---

## Phase 9: User Story 7 — Admin Suite (FR-015, FR-016, FR-017, FR-018)

**Story goal**: Verify admin login/rejection, employee list, config, system health, and duplicate employee prevention.

**Independent test criteria**: `test_admin.py` passes with `SMOKE_ADMIN_PIN` + `SMOKE_ADMIN_PASSWORD` + `SMOKE_EMPLOYEE_PIN` set.

- [x] T013 [P] [US7] Create `backend/tests/smoke/test_admin.py`:
  - `test_admin_login_returns_token`: `POST /admin/auth/login` with `SMOKE_ADMIN_PIN` + `SMOKE_ADMIN_PASSWORD` → 200, assert `access_token` non-empty
  - `test_admin_login_wrong_password_returns_401`: `POST /admin/auth/login` with `SMOKE_ADMIN_PIN` + `"wrong"` → 401
  - `test_admin_employees_list_is_nonempty`: `GET /admin/employees` + admin auth → 200, assert response is list with at least 1 item
  - `test_admin_config_returns_data`: `GET /admin/config` + admin auth → 200, assert response is non-empty
  - `test_admin_system_health_returns_200`: `GET /admin/system/health` + admin auth → 200
  - `test_create_duplicate_employee_returns_409`: `POST /admin/employees` with `{"name": "Smoke Duplicate", "pin": SMOKE_EMPLOYEE_PIN}` + admin auth → 409

---

## Phase 10: CI/CD Integration

> GitHub Actions workflow for automated post-deploy trigger.

- [x] T014 Create `.github/workflows/smoke.yml` triggered via `workflow_run` after the main deploy workflow succeeds, with steps: install `httpx pytest pytest-asyncio`, run `pytest backend/tests/smoke/ -v --junitxml=backend/tests/smoke/results/smoke-results.xml` with all `SMOKE_*` secrets mapped to env vars, and upload `smoke-results.xml` as an artifact via `actions/upload-artifact@v4`
- [x] T015 [P] Add `backend/tests/smoke/results/` to `.gitignore` (XML files only, keep `.gitkeep`)
- [x] T016 [P] Add `pytest-asyncio` and `httpx` to `backend/requirements.txt` or `backend/requirements-dev.txt` if not already present; add `asyncio_mode = "auto"` to `backend/pytest.ini` or `pyproject.toml` `[tool.pytest.ini_options]`

---

## Phase 11: Polish & Cross-Cutting Concerns

- [x] T017 Verify `backend/tests/smoke/conftest.py` `env_guard` fixture prints a developer-friendly error listing every missing/invalid variable before failing (not a raw `KeyError`)
- [x] T018 Verify all test functions include a docstring or comment mapping them to their FR number (e.g., `# FR-005`)
- [x] T019 [P] Create `backend/tests/smoke/__init__.py` (empty) so pytest discovers the package correctly
- [ ] T020 Manual operational step — provision smoke-test employee account in production (unique PIN for `SMOKE_EMPLOYEE_PIN`; PIN `0000` must never be provisioned)
- [ ] T021 Manual operational step — add GitHub Actions secrets: `SMOKE_BASE_URL`, `SMOKE_EMPLOYEE_PIN`, `SMOKE_ADMIN_PIN`, `SMOKE_ADMIN_PASSWORD`
- [ ] T022 [P] Run full suite locally against production (`SMOKE_BASE_URL=https://omarahmedayoub.xyz pytest backend/tests/smoke/ -v --junitxml=backend/tests/smoke/results/smoke-results.xml`) and confirm all non-AI tests pass within 120 seconds and XML report is generated

---

## Dependencies

```
Phase 1 (Setup) → Phase 2 (Foundational: conftest + WAV fixture)
Phase 2 → Phase 3 (test_infra.py) — conftest provides smoke_client
Phase 2 → Phase 4 (test_auth.py) — conftest provides employee_token
Phase 2 → Phase 5 (test_audio.py) — conftest provides employee_headers + smoke_wav
Phase 2 → Phase 6 (test_ai.py) — conftest provides employee_headers + smoke_wav
Phase 2 → Phase 7 (test_expenses.py) — conftest provides employee_headers + admin_headers + smoke_wav
Phase 2 → Phase 8 (test_corrections.py) — conftest provides employee_headers
Phase 2 → Phase 9 (test_admin.py) — conftest provides admin_headers + employee PIN for duplicate test
Phases 3–9 → Phase 10 (CI/CD) — all test files must exist before workflow is useful
Phases 3–9 → Phase 11 (Polish) — cross-cutting checks after suites are written
```

**Story independence**: Phases 3–9 are independent of each other (different test files, different endpoints). They can be implemented in any order after Phase 2 is complete. T007–T013 are all marked `[P]` for parallel execution after T005 and T006 complete.

---

## Parallel Execution Examples

After T005 and T006 are complete, the following tasks can run in parallel:

```
T007 (test_infra.py)     ┐
T008 (test_auth.py)      │
T009 (test_audio.py)     ├─ all parallel after T006
T010 (test_ai.py)        │
T011 (test_expenses.py)  │
T012 (test_corrections)  │
T013 (test_admin.py)     ┘
```

After all test files exist:

```
T014 (smoke.yml)         ┐
T015 (.gitignore)        ├─ parallel
T016 (dependencies)      ┘
```

---

## Implementation Strategy

**MVP (immediate value)**: Complete Phases 1–2 + Phase 3 (T001–T007). This gives a runnable infrastructure check that validates the production server is up with no credentials required.

**Full non-AI suite**: Complete through Phase 9 (T001–T013). All critical flows covered, no AI cost.

**Full automated suite**: Complete all phases (T001–T022). CI/CD triggers automatically after deploy.

---

## Summary

| Phase | Story | Tasks | Parallelizable |
|-------|-------|-------|----------------|
| Setup | — | T001–T004 | T002, T003, T004 |
| Foundational | — | T005–T006 | Sequential |
| Infrastructure | US1 | T007 | Yes (after T006) |
| Auth | US2 | T008 | Yes (after T006) |
| Audio | US3 | T009 | Yes (after T006) |
| AI (opt-in) | US4 | T010 | Yes (after T006) |
| Expenses | US5 | T011 | After T006 |
| Corrections & Glossary | US6 | T012 | Yes (after T006) |
| Admin | US7 | T013 | Yes (after T006) |
| CI/CD | — | T014–T016 | T015, T016 |
| Polish | — | T017–T022 | T019, T022 |

**Total**: 22 tasks across 11 phases
**Parallel opportunities**: 14 tasks parallelizable
**Manual steps**: T020, T021 (operational, non-code)
**Suggested MVP scope**: T001–T007 (infrastructure validation, no credentials needed)
