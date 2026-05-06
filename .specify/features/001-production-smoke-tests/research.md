# Research: Production Smoke Test Suite

**Feature**: 001-production-smoke-tests
**Date**: 2026-05-03

---

## Decision 1: Test framework for HTTP smoke tests

**Decision**: pytest + httpx (async)
**Rationale**: The existing backend already uses pytest with httpx for integration tests. Using the same stack means no new dependencies, identical fixture patterns, and shared conftest infrastructure. `httpx.AsyncClient` with a real `base_url` requires zero changes to the existing client setup.
**Alternatives considered**:
- `requests` (sync): simpler but inconsistent with async codebase patterns
- `playwright`: correct for browser/UI tests but overkill for pure API verification
- `locust`: built for load testing, not assertion-based smoke tests

---

## Decision 2: JUnit XML report generation

**Decision**: `pytest-junit` via `--junitxml` flag — built into pytest, zero additional dependencies
**Rationale**: `pytest --junitxml=tests/smoke/results/smoke-results.xml` produces standard JUnit XML compatible with GitHub Actions, GitLab CI, Jenkins, and every major CI platform. No plugin required.
**Alternatives considered**:
- `pytest-html`: human-readable HTML but not machine-parseable by CI
- Custom reporter: unnecessary when `--junitxml` is built in

---

## Decision 3: Expense teardown mechanism

**Decision**: `DELETE /admin/expenses/{uuid}` using the admin JWT obtained during the suite run
**Rationale**: This endpoint exists in the admin router and requires no new code. The smoke suite already acquires an admin token in the admin suite. Sharing the admin token across suites (via a session-scoped fixture) enables teardown without additional auth calls.
**Alternatives considered**:
- Direct DB deletion via SSH: fragile, requires VPS access, not automatable in CI
- Marking expenses with a test flag and batch-deleting: requires schema change

---

## Decision 4: Credential and secret management

**Decision**: Environment variables only — `SMOKE_BASE_URL`, `SMOKE_EMPLOYEE_PIN`, `SMOKE_ADMIN_PIN`, `SMOKE_ADMIN_PASSWORD`, `SMOKE_RUN_AI`
**Rationale**: Consistent with how the existing test suite handles `TEST_DATABASE_URL`. In CI/CD (GitHub Actions), these map directly to repository secrets. Locally, engineers source a `.env.smoke` file that is gitignored.
**Alternatives considered**:
- `.env.smoke` file read by conftest: acceptable locally but secrets must still come from env in CI
- Vault/secrets manager: over-engineered for a 5-variable set

---

## Decision 5: Audio fixture for AI tests

**Decision**: A 2-second 16kHz mono WAV file containing the Arabic phrase `"اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"` (I bought lunch from KFC for 35 pounds)
**Rationale**: This phrase is already used throughout the existing unit and integration test suite, so expected transcription output is well-understood. The phrase contains a vendor name (KFC / كنتاكي) and an amount (35), making extraction assertions straightforward. At 16kHz mono, the file is ~64 KB — trivial to commit to the repo.
**Cost estimate**: ~50 input tokens for transcription + ~150 tokens for extraction = well under $0.01 per run
**Alternatives considered**:
- Synthetic silence: transcribes to empty string, useless for pipeline validation
- Longer real-world audio: higher cost, harder to assert on

---

## Decision 6: Per-request timeout

**Decision**: 30 seconds, configured as `httpx.AsyncClient(timeout=30.0)`
**Rationale**: Production API calls (especially AI normalize → transcribe → extract) can take 5–15 seconds. 30 seconds provides headroom without letting a hung request stall a CI pipeline indefinitely. The `/health` and auth endpoints should respond in under 1 second; any timeout on those is a clear infrastructure failure.
**Alternatives considered**:
- 10 seconds: too tight for AI pipeline endpoints under load
- 60 seconds: too permissive; a 60-second hang in CI is unacceptable

---

## Decision 7: Rate-limit test strategy

**Decision**: Use PIN `0000` for all negative/rate-limit tests. This PIN is reserved as non-existent in production and will never be provisioned as a real account.
**Rationale**: Eliminates all lockout risk. The rate-limit counter increments per IP + per PIN combination. Using a PIN that doesn't exist means failed attempts count against the `0000` PIN's counter, not any real user's. After the test, the `0000` counter eventually resets naturally.
**Alternatives considered**:
- Using a real but inactive employee: risks locking out the account if the PIN is reused
- Resetting rate limit counter via admin API: no such endpoint exists

---

## Decision 8: Suite isolation and ordering

**Decision**: Suites run in dependency order — Infrastructure → Auth → Audio → Expenses → Corrections → Admin. Each suite is an independent pytest file. The admin token is obtained once per session via a session-scoped fixture and reused.
**Rationale**: Running auth before expenses ensures a valid token exists before authenticated calls. Running admin last minimizes the risk that a partial admin-suite failure leaves the expense teardown unable to run.
**Alternatives considered**:
- Fully parallel execution: faster but creates race conditions on shared test data (expense UUID)
- Random order: defeats dependency guarantees

---

## Constitution Compliance Notes

- **Principle 5 (Tech Stack)**: Suite uses Python + pytest + httpx — consistent with existing backend test stack. No new constitutional technology introduced.
- **Principle 6 (Layered Architecture)**: Smoke tests call the public API surface only. They do not import or depend on any internal backend module.
- **Principle 7 (Security by Default)**: All credentials via environment variables. PIN `0000` strategy ensures no real account lockout. Admin token used only for teardown and read operations.
- **Principle 9 (Runtime Configurability)**: Suite validates `GET /api/config/client` returns expected runtime config keys — directly testing this principle's implementation.
