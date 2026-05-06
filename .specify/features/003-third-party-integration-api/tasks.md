# Tasks: Third-Party Integration API

**Feature**: 003-third-party-integration-api
**Branch**: feat/003-third-party-integration-api
**Plan**: [impl-plan.md](impl-plan.md) | **Spec**: [spec.md](spec.md)
**Generated**: 2026-05-05

User stories derived from spec scenarios (no explicit P1/P2/P3 in spec — assigned by criticality):

- **US1 (P1)** — External system pulls finalized expenses (Scenarios 2, 3, 4, 11; FR-02–06, FR-11–13)
- **US2 (P1)** — Admin issues, lists, and revokes API keys (Scenarios 1, 5; FR-01, FR-10)
- **US3 (P2)** — Sync bug fixes ensure correct data reaches the integration surface (Scenarios 9, 10; Bugs 1 & 2)
- **US4 (P2)** — Rate limiting, audit logging, and isolation from app/admin auth (Scenario 6; FR-07–09)
- **US5 (P3)** — Google Sheets reference integration validates the pipeline end-to-end (Scenario 7; FR-14)

---

## Phase 1: Setup

- [x] T001 Verify branch `feat/003-third-party-integration-api` is checked out and `dist/` is current; confirm `.specify/features/003-third-party-integration-api/` artifacts (spec, plan, research, data-model, contracts) are present
- [x] T002 [P] Add `google-auth>=2.29.0` and `gspread>=6.1.0` to `backend/requirements.txt`
- [x] T003 [P] Add i18n keys `admin.integrations.*` (title, list, create, revoke, copyOnce, lastUsed, requestCount, expires, active, revoked) to `src/admin/i18n/admin-en.json` and `src/admin/i18n/admin-ar.json`

---

## Phase 2: Foundational (blocks all user stories)

- [x] T004 Create Alembic migration `backend/alembic/versions/007_integration_api_keys.py` adding `integration_api_keys` table (id UUID PK, label, key_hash unique, key_prefix, created_by FK→employees.id, created_at, expires_at nullable, last_used_at nullable, revoked_at nullable, request_count BIGINT default 0), unique index on `key_hash`, index on `created_by`, idempotent `CREATE ROLE pillars_integration_ro NOLOGIN`, and `GRANT SELECT ON expenses, employees, corrections, ai_usage_log TO pillars_integration_ro`
- [x] T005 [P] Create SQLAlchemy model `backend/app/models/integration_api_key.py` (`IntegrationApiKey` with `Mapped[]`/`mapped_column()`); register in `backend/app/models/__init__.py`
- [x] T006 [P] Create Pydantic schemas in `backend/app/schemas/integration.py`: `IntegrationKeyCreate`, `IntegrationKeyCreated` (with `raw_key`), `IntegrationKeyPublic`, `CorrectionRecord`, `AiUsageRecord`, `EmployeeRef`, `AiExtractedFields`, `ExpenseIntegrationRecord`, `IntegrationExpenseList` — all `ConfigDict(from_attributes=True)`
- [ ] T007 Apply migration: `docker compose exec api alembic upgrade head`; verify table + role exist via `\d integration_api_keys` and `\du pillars_integration_ro`
- [x] T008 [P] Seed `app_config` keys via `backend/app/cli/seed_config.py`: `integration.rate_limit_per_minute=60`, `integration.signed_url_ttl_seconds=900`, `integration.max_page_size=200`, `integration.default_page_size=50`

---

## Phase 3: User Story 3 — Sync Bug Fixes (US3, P2 — runs first to establish data correctness)

**Goal**: Ensure the data the integration API will read is correct: 409 responses are treated as success on the client and old audio files are cleaned up server-side.

**Independent test**: Submit the same expense twice → exactly one DB row, client status `synced`, no retry increment. Re-record an existing expense with a different audio extension → only the new file remains on disk.

- [x] T009 [US3] Update `src/hooks/useSyncService.ts` expense-sync error handler: when `error.status === 409` on a POST attempt (i.e., `!expense.synced_at`), mark expense `synced` (mirror 201 path), do NOT increment `retry_count`, do NOT set `permanently_failed`
- [x] T010 [US3] Update `backend/app/services/expense_service.py` `update_expense()`: before writing new audio, if `existing.audio_path` is set and `!= new_audio_path`, `Path(existing.audio_path).unlink(missing_ok=True)` inside try/except OSError → log warning, do not abort
- [x] T011 [P] [US3] Add unit test `backend/tests/unit/test_expense_service_audio_cleanup.py` covering: extension change deletes old file; missing old file logs warning and proceeds; same path skips deletion
- [x] T012 [P] [US3] Add Vitest test `src/hooks/__tests__/useSyncService.409.test.ts` verifying 409 on POST → expense becomes `synced`, retry_count unchanged

**Checkpoint**: US3 independently testable via the two tests above; bug fixes are isolated and do not depend on later phases.

---

## Phase 4: User Story 1 — External System Pulls Expenses (US1, P1 — MVP core)

**Goal**: Authorized external system can list completed expenses (paginated, with `since` filter) and fetch a single expense by UUID, including signed URLs for audio/image, all AI metadata and corrections.

**Independent test**: With a valid API key, `GET /api/integration/v1/expenses?since=...&page_size=...` returns paginated `ExpenseIntegrationRecord`s; `GET /api/integration/v1/expenses/{uuid}` returns a single record with valid 15-min signed `audio_url`/`image_url`. Invalid/missing/revoked key → 401. Bad UUID → 422. Non-completed expense → 404.

- [x] T013 [US1] Create `backend/app/utils/signed_urls.py` with `generate_file_token(uuid: UUID, file_type: Literal["audio","image"], ttl_seconds: int) -> str` and `verify_file_token(token: str) -> tuple[UUID, str]` using HMAC-SHA256 over `f"{uuid}:{file_type}:{expiry}"` with `settings.secret_key`; base64url-encode payload + signature
- [x] T014 [P] [US1] Create `backend/app/repositories/integration_repository.py`: `list_completed_expenses(session, since, cursor, page_size)` returning `(rows, next_cursor, total)` joining `expenses` (status=`completed`) + `employees` + eager-loading `corrections` and `ai_usage_log`; ordered by `(updated_at, uuid)`; cursor is base64url JSON `{updated_at, uuid}`. Include `get_completed_expense_by_uuid(session, uuid)` returning a single row or None
- [x] T015 [US1] Create `backend/app/dependencies/integration_auth.py` with `get_integration_key()` FastAPI dependency: parse `Authorization: Bearer <key>`, SHA-256 hash, lookup where `revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())`, `hmac.compare_digest` on hash, update `last_used_at` and increment `request_count` on success, raise `HTTPException(401, "Unauthorized")` on any failure. MUST NOT touch `rate_limit_attempts` or employee lockout fields
- [x] T016 [US1] Create `backend/app/services/integration_service.py`: `list_expenses(session, key, since, cursor, page_size)` and `get_expense(session, key, uuid)` — call repo, build `ExpenseIntegrationRecord` projections, attach `audio_url`/`image_url` via `generate_file_token` (read TTL from app_config), return `IntegrationExpenseList` or single record
- [x] T017 [US1] Create `backend/app/routers/integration.py` mounted at `/api/integration/v1`: `GET /expenses` (deps: `get_integration_key`, query validation: `since` ISO 8601 → 422, `page_size` 1–200 → 422, `cursor` base64url → 422 malformed / 400 expired), `GET /expenses/{uuid}` (UUID v4 validation → 422; not found OR not completed → 404 generic), `GET /files/{token}` (PUBLIC, no key dep): verify HMAC, derive path from `expenses.audio_path`/`image_path`, stream with correct `Content-Type` (audio/webm, audio/mp4, image/jpeg); 400 malformed, 403 expired/invalid, 404 file missing
- [x] T018 [US1] Register `integration.router` in `backend/app/main.py` AFTER existing routers; ensure no shared dependencies with employee/admin auth
- [x] T019 [US1] Add response middleware/dependency in the integration router that injects `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security: max-age=31536000` on every response (including errors); strip any `Server`/`X-Powered-By` headers
- [x] T020 [P] [US1] Integration test `backend/tests/integration/test_integration_expenses_list.py`: seed 3 completed + 2 non-completed expenses; assert list returns only completed, pagination via `next_cursor` works, `since` filter respected, 401 on bad key, 422 on bad `page_size`/`since`
- [x] T021 [P] [US1] Integration test `backend/tests/integration/test_integration_expense_get.py`: 200 with full payload + valid signed URLs; 404 on unknown UUID; 404 on `pending` expense; 422 on malformed UUID; 401 on revoked key
- [x] T022 [P] [US1] Integration test `backend/tests/integration/test_integration_files.py`: valid token streams file; expired token → 403; tampered signature → 403; malformed → 400; missing file on disk → 404; path traversal attempt structurally impossible (token encodes UUID only)
- [x] T023 [P] [US1] Unit test `backend/tests/unit/test_signed_urls.py`: round-trip generate→verify; expiry enforcement; tamper detection; type-mismatch rejection

**Checkpoint**: US1 delivers the MVP. External callers can read all completed expenses end-to-end.

---

## Phase 5: User Story 2 — Admin Key Management (US2, P1)

**Goal**: Admins create, list, and revoke integration API keys via the admin panel; raw key shown once at creation; usage stats visible.

**Independent test**: From `/admin/integrations`, admin creates a key with label "Test", sees raw key once, sees it appear in the list with prefix + active status. Revoke → list shows revoked. Subsequent API call with revoked key → 401 (validates US1 + US2 boundary).

- [x] T024 [US2] Create `backend/app/repositories/admin_integration_repository.py`: `create_key(session, label, expires_at, created_by)` (returns raw + ORM), `list_keys(session)`, `get_key(session, id)`, `revoke_key(session, id)` (sets `revoked_at = now()`, raises if already revoked)
- [x] T025 [US2] Create `backend/app/routers/admin/integration_keys.py` mounted at `/admin/integration/keys` (admin JWT dep): `POST /` → 201 `IntegrationKeyCreated` (generate via `secrets.token_urlsafe(32)`, store SHA-256 hash + 8-char prefix, return `raw_key` once); `GET /` → 200 list of `IntegrationKeyPublic` with `is_active` computed; `DELETE /{id}` → 204 (404 if not found, 409 if already revoked); write `admin_audit_log` row on every action
- [x] T026 [US2] Register admin integration router in `backend/app/routers/admin/__init__.py`
- [x] T027 [P] [US2] Extend `src/admin/services/adminApiClient.ts` with `listIntegrationKeys()`, `createIntegrationKey({label, expires_at})`, `revokeIntegrationKey(id)`
- [x] T028 [US2] Create `src/admin/pages/IntegrationsPage.tsx`: list table (label, prefix, created, expires, last_used, request_count, status), create form (label + optional expiry), modal showing raw key once with copy-to-clipboard + warning, revoke confirmation dialog. Use existing `AdminTable`/`AdminCard`/`AdminBadge`
- [x] T029 [US2] Register `/admin/integrations` lazy route in `src/admin/AdminApp.tsx` and add sidebar entry "Integrations" in `src/admin/AdminSidebar.tsx` (icon: key/plug)
- [x] T030 [P] [US2] Integration test `backend/tests/integration/test_admin_integration_keys.py`: admin creates key → 201 with `raw_key`; list shows new key without `raw_key`; revoke → 204; second revoke → 409; non-admin → 401; subsequent integration API call with revoked key → 401

**Checkpoint**: US2 complete. Admins fully self-serve; combined with US1 the integration is production-usable.

---

## Phase 6: User Story 4 — Rate Limiting, Audit Logging, Isolation (US4, P2)

**Goal**: Per-key 60 req/min limit enforced before DB; every call audit-logged; integration auth failures do not affect employee/admin auth state.

**Independent test**: Hammer integration list endpoint > 60/min with one key → 429 with `Retry-After`; admin audit log shows entries for each request; concurrent employee logins/admin sessions unaffected; bad integration keys do NOT increment `rate_limit_attempts` or `failed_login_count`.

- [x] T031 [US4] Add slowapi limiter in `backend/app/dependencies/integration_rate_limit.py` with custom key function extracting Bearer token prefix (NOT IP), reading limit from `app_config` key `integration.rate_limit_per_minute`. Apply via `@limiter.limit(...)` decorator on integration router endpoints
- [x] T032 [US4] Wire 429 handler returning `Retry-After: <seconds>` header and generic message; ensure handler is scoped to integration router only and does not leak into existing rate-limit handlers
- [x] T033 [US4] In `integration_service.py` (and admin key router), append a row to `admin_audit_log` per request: actor=`integration:<key.label>`, action=`integration.api.call`, resource=endpoint path, status_code, source_ip (from `request.client.host`), record_count for list calls. Use a fresh session/transaction so audit writes don't roll back with request errors
- [x] T034 [US4] Verify `get_integration_key` does not call into employee auth helpers; add an explicit assertion in code review checklist; document in `backend/app/dependencies/integration_auth.py` docstring
- [x] T035 [P] [US4] Integration test `backend/tests/integration/test_integration_rate_limit.py`: 60 requests succeed, 61st → 429 with `Retry-After`; second key unaffected; verify pre-DB enforcement (mock DB to assert not called on 429)
- [x] T036 [P] [US4] Integration test `backend/tests/integration/test_integration_audit_log.py`: one valid + one 401 + one 429 → three audit rows with correct status codes and key labels (or `null` for 401 with no valid key); verify `rate_limit_attempts` and employee `failed_login_count` UNCHANGED after a barrage of bad integration requests
- [x] T037 [P] [US4] Update `IntegrationsPage.tsx` to render `request_count` and `last_used_at` columns (already in schema — confirm wired); add tooltip "Updated on each authenticated request"

**Checkpoint**: US4 complete. Security and isolation guarantees from FR-07/08/09 verified.

---

## Phase 7: User Story 5 — Google Sheets Reference Integration (US5, P3)

**Goal**: Standalone script writes synced expenses into a designated Google Sheet, deduplicates by UUID, runnable manually.

**Independent test**: With env vars set and a valid API key, run `python backend/scripts/google_sheets_sync.py --since 2026-01-01` → target sheet contains rows for all completed expenses, no duplicates on re-run.

- [x] T038 [US5] Create `backend/scripts/google_sheets_sync.py`: argparse (`--since`, `--sheet-id` optional override); load creds (prefer `GOOGLE_SERVICE_ACCOUNT_JSON`, fallback `GOOGLE_OAUTH2_CREDENTIALS_JSON`); fetch paginated expenses from `INTEGRATION_API_BASE_URL` using `INTEGRATION_API_KEY`; map row: `[uuid, expense_date, employee.name, vendor, category, amount, currency, own_money, corrections_count>0 ? "yes":"no", synced_at]`; read existing UUIDs from sheet column A; append only new rows via `gspread`
- [x] T039 [P] [US5] Create `backend/scripts/README_google_sheets.md` documenting required env vars, service account setup, sheet sharing, sample run command, expected output
- [x] T040 [P] [US5] Add unit test `backend/tests/unit/test_google_sheets_mapping.py` covering row-mapping function (pure, no network) — happy path, missing audio/image, corrections_count edge cases

**Checkpoint**: US5 acceptance test for the entire integration; FR-14 satisfied.

---

## Phase 8: Polish & Cross-Cutting

- [x] T041 [P] Run smoke tests against staging once deployed: list endpoint, get endpoint, file URL retrieval, admin key CRUD; document in `backend/tests/smoke/test_integration_smoke.py`
- [x] T042 [P] Update `CLAUDE.md` API endpoints table to include `/api/integration/v1/*` and `/admin/integration/keys/*`; add `IntegrationsPage` to admin pages list
- [x] T043 [P] Update `README.md` (if present) or create `docs/integration-api.md` with consumer-facing usage example: auth header, pagination loop, signed URL refresh, rate limit handling
- [x] T044 Run `npx tsc --noEmit` and `docker compose exec api pytest` — fix any failures
- [x] T045 Build production frontend: `npx vite build` — confirm `IntegrationsPage` is in a lazy-loaded admin chunk (no impact on main bundle size)
- [x] T046 Validate Constitution compliance one last time: P5 (SQLAlchemy 2.0 + Pydantic V2 only), P6 (router→service→repo, no reverse imports), P7 (SHA-256 hash, constant-time compare, rate limit, audit log, RO role, OWASP table), P9 (limits configurable via `app_config`)
- [x] T047 Mark feature complete: update `.specify/features/003-third-party-integration-api/checklists/requirements.md` with implementation date; tag commit

---

## Dependencies

```
Phase 1 (Setup)
  ↓
Phase 2 (Foundational: migration, model, schemas, config)
  ↓
  ├─→ Phase 3 (US3 — bug fixes; independent of integration code)
  ├─→ Phase 4 (US1 — read API; needs Phase 2)
  │     ↓
  │     Phase 5 (US2 — admin keys; needs US1's auth dep + schemas)
  │     ↓
  │     Phase 6 (US4 — rate limit/audit; layers on US1+US2)
  │     ↓
  │     Phase 7 (US5 — Google Sheets script; needs US1+US2 live)
  ↓
Phase 8 (Polish)
```

**Story independence**:
- US3 is fully isolated — can ship alone as a hotfix.
- US1 + US2 are the MVP and ship together (an API with no key-management UI is not usable).
- US4 hardens US1+US2 but the API works without it (degraded security posture).
- US5 is the acceptance test consumer — does not block the API's release.

---

## Parallel Execution Examples

**Phase 2 (after T004 lands)**: T005, T006, T008 can run in parallel.

**Phase 4 tests**: T020, T021, T022, T023 are all `[P]` — different test files, run together.

**Phase 5 frontend + backend**: T024 (repo) and T027 (frontend client) can be drafted in parallel; T025 must follow T024.

**Phase 6 tests**: T035, T036, T037 are independent.

**Phase 8**: T041, T042, T043 all `[P]`.

---

## MVP Scope

**Minimum viable release**: Phase 1 + Phase 2 + Phase 3 (US3) + Phase 4 (US1) + Phase 5 (US2).
This delivers: bug fixes shipped, integration API live, admins can issue/revoke keys.
Defer US4 hardening and US5 reference script to a follow-up if release pressure demands — but US4 is strongly recommended before exposing the endpoint publicly.

---

## Definition of Done (per task)

- Code follows P5 (SQLAlchemy 2.0 + Pydantic V2) and P6 (layered imports)
- New endpoints have at least one integration test
- No new lint/type errors (`npx tsc --noEmit`, `pytest` clean)
- i18n keys added for any new UI strings (en + ar)
- No raw SQL; all DB access via ORM
- No secrets, raw keys, or PII in logs
