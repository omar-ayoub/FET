# Data Model: Production Smoke Test Suite

**Feature**: 001-production-smoke-tests
**Date**: 2026-05-03

---

## Entities

The smoke suite does not define new database entities. It exercises existing production entities via the API. This document describes the **test-runtime data model** — the configuration, fixtures, and ephemeral records the suite works with.

---

## Smoke Test Configuration

Supplied entirely via environment variables. No file-based config.

| Variable | Type | Required | Default | Description |
|----------|------|----------|---------|-------------|
| `SMOKE_BASE_URL` | string (URL) | YES | — | e.g. `https://omarahmedayoub.xyz` |
| `SMOKE_EMPLOYEE_PIN` | string (4 digits) | YES | — | Valid employee PIN in production |
| `SMOKE_ADMIN_PIN` | string (4 digits) | YES | — | Admin account PIN |
| `SMOKE_ADMIN_PASSWORD` | string (min 6 chars) | YES | — | Admin account password |
| `SMOKE_RUN_AI` | `"true"` or absent | NO | off | Enables opt-in AI test suite |

**Validation rules**:
- Suite startup must fail with a clear error if any required variable is missing
- `SMOKE_BASE_URL` must begin with `https://`
- PINs must be exactly 4 digits

---

## Session State (runtime, not persisted)

| Object | Scope | Description |
|--------|-------|-------------|
| `employee_token` | function | JWT obtained from `POST /auth/login`. Used by all employee-authenticated requests. Expires after each test function. |
| `admin_token` | session | JWT obtained from `POST /admin/auth/login`. Created once per suite run, reused for teardown. |
| `test_expense_uuid` | function | UUID generated fresh per test run. Used to create and then delete the smoke-test expense. |

**Lifecycle**:
1. Suite start → acquire `admin_token` (session scope)
2. Per-test → acquire `employee_token` (function scope)
3. Expense test → generate `test_expense_uuid` → create expense → assert → teardown (delete via admin token)
4. Suite end → `admin_token` discarded

---

## Audio Fixture

| Field | Value |
|-------|-------|
| File path | `backend/tests/smoke/fixtures/sample_ar.wav` |
| Format | WAV, PCM 16-bit |
| Sample rate | 16000 Hz |
| Channels | 1 (mono) |
| Duration | ~2 seconds |
| Size | ~64 KB |
| Content | Arabic: `"اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"` |
| Committed to repo | Yes |

**AI assertion rules**:
- Transcription: assert `len(transcription) > 0` and response is valid UTF-8 Arabic text
- Extraction: assert `expense.amount` is a positive number and `expense.vendor` is a non-empty string
- Do NOT assert on exact transcription text (AI output varies across model versions)

---

## Ephemeral Production Records

Records created during the suite and their teardown strategy:

| Record type | Table | Created by | Teardown method | Teardown timing |
|-------------|-------|------------|-----------------|-----------------|
| Test expense | `expenses` | `POST /api/expenses` | `DELETE /admin/expenses/{uuid}` | `finally` block after assertions |
| Correction batch | `corrections` | `POST /api/corrections/batch` | Not deleted (additive, low volume) | N/A |
| Glossary entry | `entity_glossary` | `POST /api/glossary/sync` | Not deleted (additive, low volume) | N/A |

**Uniqueness guarantees**:
- `test_expense_uuid` is generated with `uuid.uuid4()` per run — collision probability is negligible
- Correction and glossary entries created with unique AI values (e.g., `smoke-test-vendor-{uuid}`) to avoid polluting real data

---

## Test Fixture Structure (files)

```
backend/tests/smoke/
├── conftest.py                      # Client, auth fixtures, env validation
├── fixtures/
│   └── sample_ar.wav                # 2s Arabic WAV for AI tests
├── results/                         # gitignored; JUnit XML written here
│   └── smoke-results.xml            # (generated at runtime)
├── test_infra.py                    # FR-001, FR-002, FR-003, FR-004
├── test_auth.py                     # FR-005, FR-006, FR-007
├── test_audio.py                    # FR-008
├── test_ai.py                       # FR-009, FR-010 (opt-in)
├── test_expenses.py                 # FR-011, FR-012, FR-019
├── test_corrections.py              # FR-013, FR-014
└── test_admin.py                    # FR-015, FR-016, FR-017, FR-018
```
