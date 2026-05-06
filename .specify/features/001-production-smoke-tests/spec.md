# Feature Specification: Production Smoke Test Suite

**Feature ID**: 001
**Branch**: feat/001-production-smoke-tests
**Created**: 2026-05-03
**Status**: Clarified

---

## Summary

A dedicated test suite that validates the live production environment at `https://omarahmedayoub.xyz` by executing real HTTP requests against every major API surface. The suite verifies that all critical user-facing flows work end-to-end after each deployment, without touching or corrupting production data beyond what it explicitly creates and cleans up.

---

## Clarifications

### Session 2026-05-03

- Q: When should the smoke suite run — manually or automatically? → A: Both — triggered automatically by the CI/CD pipeline immediately after each successful deploy, and runnable manually by any engineer with credentials.
- Q: How should test expenses be deleted in teardown? → A: Via the admin `DELETE /admin/expenses/{uuid}` endpoint using the admin session token obtained during the suite run.
- Q: What is the per-request timeout? → A: 30 seconds per request; any request exceeding this threshold is counted as a failure.
- Q: What test report format should the suite produce? → A: Both human-readable console output and JUnit XML (written to `tests/smoke/results/smoke-results.xml`) so results integrate with CI/CD dashboards.
- Q: How should the rate-limit test avoid locking out the smoke-test IP? → A: Use a PIN that is guaranteed not to exist (e.g., `0000`) for all negative/rate-limit tests — no real account is ever targeted, eliminating lockout risk entirely.

---

## Problem Statement

Currently there is no automated way to verify that the deployed production stack is healthy beyond the `/health` endpoint. Code-level tests run against a local test database with all external calls mocked — they cannot detect configuration drift, broken environment variables, expired credentials, networking issues, or regressions introduced during deployment. A broken production environment can go undetected until a field user hits the failure.

---

## Goals

- Give the team confidence that production is fully operational after every deployment
- Detect environment-level failures (wrong API keys, misconfigured Nginx, broken TLS, DB connectivity) that unit tests cannot catch
- Provide a repeatable, runnable checklist that covers every user-facing workflow
- Keep execution fast enough to run as an automated post-deploy step (under 2 minutes for non-AI suites)
- Produce machine-readable results that integrate with CI/CD dashboards

---

## Out of Scope

- Load or stress testing
- Database schema migrations (never run against live data)
- Destructive operations on production employees or configuration
- Frontend/browser UI testing (API only)
- Admin data modification beyond read operations

---

## User Scenarios & Testing

### Scenario 1: Automated post-deploy verification
After a successful deploy, the CI/CD pipeline automatically triggers the smoke suite using production credentials stored as pipeline secrets. Within 2 minutes the pipeline sees a pass/fail result and a JUnit XML report is published to the CI dashboard. If anything fails, the deploy is flagged and the pipeline output identifies exactly which endpoint and assertion broke.

**Acceptance criteria**:
- Suite is triggered automatically after each successful deploy with no manual intervention
- All 6 non-AI suites complete in under 120 seconds
- JUnit XML report written to `tests/smoke/results/smoke-results.xml`
- Each failed assertion prints the endpoint, expected value, and actual response
- Exit code is non-zero on any failure

### Scenario 2: AI pipeline verified on demand
The engineer explicitly opts in to the AI suite (costs real tokens) to verify the full voice-to-expense pipeline. A short pre-recorded Arabic audio clip is uploaded, and the suite asserts that a transcription and structured expense are returned.

**Acceptance criteria**:
- AI suite is skipped unless `SMOKE_RUN_AI=true` is set
- Total OpenAI cost per run is under $0.01 (single 2-second clip)
- Returns non-empty transcription and a valid expense object with `amount` and `vendor`

### Scenario 3: Rate-limit behavior verified safely
The auth suite verifies that repeated failed login attempts trigger a 429 response. All negative and rate-limit tests exclusively use PIN `0000`, which is guaranteed to not exist in production. No real employee account is ever targeted, and there is zero risk of locking out a valid user.

**Acceptance criteria**:
- 5 consecutive failed logins using PIN `0000` trigger 429
- No real employee PIN is ever used for negative tests
- The smoke-test IP is not locked out for subsequent suite runs

### Scenario 4: Expense created and cleaned up
The expense suite creates a real expense record via the multipart upload endpoint, verifies it was accepted, then deletes it via the admin delete endpoint so production data stays clean.

**Acceptance criteria**:
- Expense is created with a unique `device_uuid` generated per run
- Expense is deleted via `DELETE /admin/expenses/{uuid}` using the admin session token, in a `finally` block that runs regardless of pass/fail
- No orphaned test records remain after the suite completes

---

## Functional Requirements

### FR-001: Infrastructure validation
The suite must verify that the server is reachable, TLS is valid, the database is connected, and ffmpeg is available — matching the fields returned by the `/health` endpoint.

### FR-002: HTTP-to-HTTPS redirect
A plain HTTP request to the base URL must be redirected to HTTPS. The suite must follow this redirect and confirm the final response is served over HTTPS.

### FR-003: Internal tooling endpoints blocked
The API documentation endpoints must not be publicly accessible. The suite must confirm they return a non-200 response.

### FR-004: Client configuration endpoint
The public config endpoint must return all expected runtime keys including category list, feature flags, and UI settings. The suite must assert on the presence and type of each key.

### FR-005: Employee authentication — happy path
A valid 4-digit PIN must return a signed session token along with the employee's ID and name. The token must be accepted by the token verification endpoint.

### FR-006: Employee authentication — rejection
An invalid PIN must return an authentication failure response. The suite must confirm the error code without consuming valid credentials.

### FR-007: Login rate limiting
After a configurable number of consecutive failed attempts from the same source, further attempts must be blocked with a rate-limit response. All negative and rate-limit tests must use PIN `0000` (guaranteed non-existent) to eliminate any lockout risk to real accounts.

### FR-008: Audio file normalization
Uploading a valid audio file with a valid session must return a normalized audio file. Uploading an empty file must be rejected. Uploading without a session must be rejected.

### FR-009: AI transcription (opt-in)
Uploading a short pre-recorded Arabic audio clip must return a non-empty Arabic transcription. This test is gated behind an explicit opt-in flag to control cost.

### FR-010: Full AI pipeline (opt-in)
The combined normalize-transcribe-extract pipeline must process a short audio clip and return both a transcription and a structured expense with at minimum an amount and a vendor.

### FR-011: Expense creation
A multipart form upload containing audio bytes and a JSON metadata field must create an expense and return its unique identifier. Uploading the same identifier a second time must be rejected as a duplicate.

### FR-012: Expense update
An existing expense must be updatable via its unique identifier. The response must reflect the updated fields.

### FR-013: Correction submission
A batch of field corrections (AI value vs human-corrected value) must be accepted and return a success response.

### FR-014: Glossary sync
A glossary entry with a canonical name and aliases must be accepted and return a success response.

### FR-015: Admin authentication — happy path
A valid admin PIN combined with the admin password must return an admin session token.

### FR-016: Admin authentication — rejection
An incorrect admin password combined with a valid admin PIN must be rejected.

### FR-017: Admin read endpoints
With a valid admin token, the employee list, configuration view, and system health endpoints must all return successful responses with non-empty data.

### FR-018: Admin duplicate employee prevention
Attempting to create an employee with a PIN that already exists must be rejected with a conflict response.

### FR-019: Test data isolation
All test records created during the suite must be deleted in teardown via `DELETE /admin/expenses/{uuid}`, even if earlier assertions fail (teardown runs in a `finally` block). The suite must not leave orphaned records in production.

### FR-021: Per-request timeout
Every HTTP request made by the suite must have a 30-second timeout. Any request that does not respond within 30 seconds must be counted as a failure and reported as a timeout error.

### FR-022: CI/CD integration
The suite must produce a JUnit XML report at `tests/smoke/results/smoke-results.xml` in addition to console output, enabling pass/fail status to be published to CI/CD dashboards without parsing stdout.

### FR-023: Automated trigger
The suite must be executable as a CI/CD pipeline step with credentials supplied via pipeline secrets (environment variables). No interactive input or manual file editing should be required to run it.

### FR-020: Credential supply via environment
All credentials (employee PIN, admin PIN, admin password, base URL) must be supplied exclusively via environment variables. No credentials may be hardcoded in test files or committed to version control.

---

## Key Entities

### Smoke Test Configuration
| Field | Description |
|-------|-------------|
| `SMOKE_BASE_URL` | Production base URL |
| `SMOKE_EMPLOYEE_PIN` | Valid employee PIN for authenticated tests |
| `SMOKE_ADMIN_PIN` | Admin account PIN |
| `SMOKE_ADMIN_PASSWORD` | Admin account password |
| `SMOKE_RUN_AI` | Opt-in flag to enable AI tests (default: off) |

### Test Audio Fixture
| Field | Description |
|-------|-------------|
| Format | WAV, 16kHz, mono |
| Duration | ~2 seconds |
| Content | Short Arabic phrase describing a purchase |
| Location | `tests/smoke/fixtures/sample_ar.wav` |
| Cost per run | Under $0.01 in transcription tokens |

### Test Suites
| Suite | Endpoints covered | Creates data | Cleans up |
|-------|-------------------|--------------|-----------|
| Infrastructure | `/health`, `/api/config/client` | No | N/A |
| Auth | `/auth/login`, `/auth/verify` | No | N/A |
| Audio | `/api/audio/normalize` | No | N/A |
| AI (opt-in) | `/api/ai/transcribe`, `/api/ai/process` | No | N/A |
| Expenses | `/api/expenses`, `/api/expenses/{uuid}` | Yes | Yes |
| Corrections & Glossary | `/api/corrections/batch`, `/api/glossary/sync` | Yes | No |
| Admin | `/admin/auth/login`, `/admin/employees`, `/admin/config`, `/admin/system/health` | No | N/A |

---

## Success Criteria

- 100% of functional requirements have corresponding passing tests when run against a healthy production environment
- Non-AI suites complete in under 120 seconds total
- Each individual request completes within 30 seconds or is counted as a failure
- AI suite costs under $0.01 per full run
- Zero orphaned test records remain in production after suite completion
- Any single endpoint failure produces a clear, actionable error message identifying the failing assertion
- JUnit XML report is produced on every run and readable by standard CI/CD platforms
- The suite can be run by any team member with only environment variables — no local setup beyond having the credentials
- A passing suite run gives sufficient confidence to declare a deployment successful
- The CI/CD pipeline automatically triggers the suite after each successful deploy with no manual intervention

---

## Assumptions

- A dedicated smoke-test employee account exists in production with a known PIN, separate from real field users
- A dedicated admin account exists with a known PIN and password for smoke testing
- PIN `0000` does not exist as a real employee in production and never will — it is reserved for negative tests
- Rate-limit tests using PIN `0000` carry no lockout risk to real users or the smoke-test account
- The short Arabic audio fixture produces a valid transcription — content is predictable enough to assert on non-emptiness but not on exact text (AI output varies)
- Corrections and glossary sync tests do not need cleanup since they are additive and low-volume
- The suite runs from a CI/CD environment or developer machine with outbound HTTPS access to the production domain
- CI/CD pipeline secrets store `SMOKE_EMPLOYEE_PIN`, `SMOKE_ADMIN_PIN`, `SMOKE_ADMIN_PASSWORD`, and `SMOKE_BASE_URL`

---

## Dependencies

- Production environment must be running and reachable
- A smoke-test employee account and admin account must be provisioned before the suite can run
- The audio fixture file (`sample_ar.wav`) must be committed to the repository
- `SMOKE_RUN_AI=true` requires a valid OpenAI API key to be configured in production

---

## Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Rate-limit test locks out smoke-test account | None | — | PIN `0000` is used for all negative tests; it is guaranteed non-existent |
| AI suite costs increase if run too frequently | Medium | Low | Gated behind `SMOKE_RUN_AI=true`; short fixture keeps cost under $0.01 |
| Test expense not cleaned up on hard failure | Low | Low | Teardown via `DELETE /admin/expenses/{uuid}` runs in `finally` block |
| Production DB slow under load during test run | Low | Low | Suite is read-mostly; creates at most 1 expense record per run |
| CI/CD credentials exposed in logs | Low | High | Credentials supplied via pipeline secrets; never logged or echoed |
| Request hangs indefinitely blocking pipeline | Low | Medium | 30-second per-request timeout; suite fails fast on timeout |
