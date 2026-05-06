# Implementation Plan: Production Smoke Test Suite

**Feature**: 001-production-smoke-tests
**Date**: 2026-05-03
**Spec**: [spec.md](./spec.md)
**Research**: [research.md](./research.md)
**Data Model**: [data-model.md](./data-model.md)
**API Contracts**: [contracts/api-surface.md](./contracts/api-surface.md)

---

## Constitution Check

| Principle | Applies | Status | Notes |
|-----------|---------|--------|-------|
| P1 Offline-First | No | N/A | Smoke tests validate the sync API surface, not offline behavior |
| P2 Voice-First UX | No | N/A | API-only tests, no UI |
| P3 Bilingual RTL | No | N/A | Backend API tests |
| P4 AI as Assistive | Partial | Compliant | AI suite validates pipeline returns data but never auto-submits |
| P5 Constitutional Tech Stack | Yes | Compliant | pytest + httpx — consistent with existing backend test stack |
| P6 Layered Architecture | Yes | Compliant | Tests call public API only, zero internal module imports |
| P7 Security by Default | Yes | Compliant | Credentials via env vars; PIN `0000` for negative tests; admin token used minimally |
| P8 Sunlight-Readable UI | No | N/A | Backend tests |
| P9 Runtime Configurability | Yes | Compliant | FR-004 explicitly validates the config endpoint |
| P10 Progressive AI Improvement | Partial | Compliant | FR-013 validates corrections batch endpoint |

**Gate result**: PASS — no constitutional violations.

---

## Technical Context

| Item | Decision |
|------|----------|
| Test framework | pytest (async mode) + httpx.AsyncClient |
| Report format | Console + JUnit XML via `--junitxml` |
| Timeout per request | 30 seconds |
| Negative test PIN | `0000` (reserved, non-existent) |
| Expense teardown | `DELETE /admin/expenses/{uuid}` |
| AI fixture | `backend/tests/smoke/fixtures/sample_ar.wav` (2s WAV) |
| Credentials | Environment variables only |
| CI trigger | Post-deploy pipeline step |

---

## Phase 1: Foundation (conftest + fixtures)

**Task 1.1 — Create `backend/tests/smoke/conftest.py`**

Implements:
- `smoke_base_url` fixture: reads `SMOKE_BASE_URL`, validates `https://` prefix, fails loudly if missing
- `smoke_client` fixture (session scope): `httpx.AsyncClient(base_url=smoke_base_url, timeout=30.0)`
- `employee_token` fixture (function scope): calls `POST /auth/login` with `SMOKE_EMPLOYEE_PIN`, returns `access_token`
- `employee_headers` fixture: returns `{"Authorization": "Bearer <employee_token>"}`
- `admin_token` fixture (session scope): calls `POST /admin/auth/login`, returns `access_token`
- `admin_headers` fixture: returns `{"Authorization": "Bearer <admin_token>"}`
- `env_guard` autouse fixture: at session start, check all required env vars exist and fail with a clear message listing what's missing
- `smoke_wav` fixture: returns `Path("backend/tests/smoke/fixtures/sample_ar.wav").read_bytes()`

**Task 1.2 — Create `backend/tests/smoke/fixtures/sample_ar.wav`**

Generate a 2-second 16kHz mono WAV containing Arabic speech:
- Option A: Use the existing `_make_wav_bytes()` helper from the integration tests (creates a valid but silent WAV — good enough for normalization tests)
- Option B: Record a real 2-second clip for AI tests

For the audio and normalization suites: silent WAV is sufficient.
For the AI suite: a real Arabic speech clip is required. Provide a pre-recorded fixture.

**Task 1.3 — Create `backend/tests/smoke/results/.gitkeep`**

Ensure the results directory exists and is tracked. Add `backend/tests/smoke/results/*.xml` to `.gitignore`.

---

## Phase 2: Test Suites (one file per suite)

**Task 2.1 — `test_infra.py`** (FR-001, FR-002, FR-003, FR-004)

```
test_health_returns_ok_with_db_and_ffmpeg
test_config_returns_all_expected_keys
test_http_redirects_to_https
test_swagger_docs_not_exposed
test_redoc_not_exposed
```

**Task 2.2 — `test_auth.py`** (FR-005, FR-006, FR-007)

```
test_login_with_valid_pin_returns_token_and_employee_info
test_token_is_accepted_by_verify_endpoint
test_login_with_invalid_pin_returns_401
test_rate_limit_triggers_after_5_failures_with_nonexistent_pin
```

**Task 2.3 — `test_audio.py`** (FR-008)

```
test_normalize_valid_wav_returns_audio_bytes
test_normalize_empty_file_returns_400
test_normalize_oversized_file_returns_413
test_normalize_without_jwt_returns_401
```

**Task 2.4 — `test_ai.py`** (FR-009, FR-010) — guarded by `pytest.mark.skipif`

```python
AI_ENABLED = os.getenv("SMOKE_RUN_AI", "").lower() == "true"
pytestmark = pytest.mark.skipif(not AI_ENABLED, reason="SMOKE_RUN_AI not set")
```

```
test_transcribe_returns_nonempty_arabic_text
test_process_returns_transcription_and_expense_with_amount_and_vendor
test_transcribe_without_jwt_returns_401
```

**Task 2.5 — `test_expenses.py`** (FR-011, FR-012, FR-019)

Uses `admin_headers` for teardown. Generates UUID per test via `uuid.uuid4()`.

```
test_create_expense_returns_device_uuid
test_duplicate_device_uuid_returns_409
test_update_expense_vendor_reflects_in_response
```

Teardown in `finally`:
```python
await admin_client.delete(f"/admin/expenses/{uuid}", headers=admin_headers)
```

**Task 2.6 — `test_corrections.py`** (FR-013, FR-014)

```
test_batch_corrections_returns_200
test_glossary_sync_returns_200
```

**Task 2.7 — `test_admin.py`** (FR-015, FR-016, FR-017, FR-018)

```
test_admin_login_returns_token
test_admin_login_wrong_password_returns_401
test_admin_employees_list_is_nonempty
test_admin_config_returns_data
test_admin_system_health_returns_200
test_create_duplicate_employee_returns_409
```

---

## Phase 3: CI/CD Integration

**Task 3.1 — Create `.github/workflows/smoke.yml`** (or equivalent)

Trigger: `on: workflow_run` after main deploy workflow succeeds

```yaml
- name: Run smoke tests
  env:
    SMOKE_BASE_URL: ${{ secrets.SMOKE_BASE_URL }}
    SMOKE_EMPLOYEE_PIN: ${{ secrets.SMOKE_EMPLOYEE_PIN }}
    SMOKE_ADMIN_PIN: ${{ secrets.SMOKE_ADMIN_PIN }}
    SMOKE_ADMIN_PASSWORD: ${{ secrets.SMOKE_ADMIN_PASSWORD }}
  run: |
    pip install httpx pytest pytest-asyncio
    pytest backend/tests/smoke/ -v \
      --junitxml=backend/tests/smoke/results/smoke-results.xml
```

```yaml
- name: Publish test results
  uses: actions/upload-artifact@v4
  with:
    name: smoke-results
    path: backend/tests/smoke/results/smoke-results.xml
```

**Task 3.2 — Add required GitHub Actions secrets**

| Secret | Value |
|--------|-------|
| `SMOKE_BASE_URL` | `https://omarahmedayoub.xyz` |
| `SMOKE_EMPLOYEE_PIN` | Dedicated smoke-test employee PIN |
| `SMOKE_ADMIN_PIN` | Admin PIN |
| `SMOKE_ADMIN_PASSWORD` | Admin password |

**Task 3.3 — Provision smoke-test accounts in production**

- Create a dedicated employee with a unique PIN (for `SMOKE_EMPLOYEE_PIN`)
- Confirm admin account exists with the PIN and password to be stored as secrets
- Reserve and never provision PIN `0000` as a real account

---

## Phase 4: Documentation

**Task 4.1 — Add smoke test section to `Documentation/DOCUMENTATION.md`**

Document:
- How to run manually: `SMOKE_BASE_URL=... pytest backend/tests/smoke/ -v`
- Required env vars and where to find them
- How to enable AI suite: `SMOKE_RUN_AI=true`
- CI/CD integration: runs automatically post-deploy

**Task 4.2 — Add `.env.smoke.example`**

```bash
SMOKE_BASE_URL=https://omarahmedayoub.xyz
SMOKE_EMPLOYEE_PIN=     # fill in
SMOKE_ADMIN_PIN=        # fill in
SMOKE_ADMIN_PASSWORD=   # fill in
# SMOKE_RUN_AI=true     # uncomment to run AI tests (costs tokens)
```

---

## Execution Order

```
1.1 conftest.py
1.2 WAV fixture
1.3 results/.gitkeep
2.1 test_infra.py
2.2 test_auth.py
2.3 test_audio.py
2.4 test_ai.py
2.5 test_expenses.py
2.6 test_corrections.py
2.7 test_admin.py
3.1 CI/CD workflow
3.2 GitHub secrets (manual — DevOps action)
3.3 Provision smoke accounts (manual — admin action)
4.1 Docs update
4.2 .env.smoke.example
```

Tasks 3.2 and 3.3 are manual operational steps, not code tasks.

---

## Definition of Done

- [ ] All 7 test files created and pass locally against production with env vars set
- [ ] JUnit XML report generated at `tests/smoke/results/smoke-results.xml`
- [ ] AI suite skipped without `SMOKE_RUN_AI=true`, runs successfully with it
- [ ] No orphaned test records remain in production after full suite run
- [ ] CI/CD workflow triggers automatically after deploy
- [ ] `.env.smoke.example` committed, `.env.smoke` gitignored
- [ ] Smoke test accounts provisioned in production
