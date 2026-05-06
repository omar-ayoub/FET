# Research: Third-Party Integration API

**Feature**: 003-third-party-integration-api
**Date**: 2026-05-05

---

## Decision 1: API Key Format and Storage

**Decision**: 32-byte cryptographically random value generated with `secrets.token_urlsafe(32)` (produces a 43-character base64url string). The first 8 characters are stored in clear as `key_prefix` for display. The full key is SHA-256 hashed; only the hash is persisted. The raw key is shown once at creation and never stored.

**Why**: Matches the existing pattern established in Principle 7 for password reset tokens (`secrets.token_urlsafe(32)` → SHA-256 hash only). 32 bytes = 256 bits of entropy, making brute-force infeasible. Storing the prefix (8 chars) lets the admin panel display "pill_xxxx..." so admins can identify which key is which without storing the full key.

**Alternatives considered**:
- UUID v4: only 122 bits of entropy; not standard for API keys
- JWT as API key: adds complexity, harder to revoke atomically

---

## Decision 2: Signed URL Mechanism for Local File Serving

**Decision**: Generate HMAC-SHA256 tokens encoding `{expense_uuid}:{file_type}:{expiry_unix_ts}`, signed with the app's `PILLARS_SECRET_KEY`. Serve files via a dedicated public endpoint `GET /api/integration/v1/files/{token}`. The token carries no file path — the server derives the path from the expense UUID and file type after verifying the token.

**Why**: Files are on a local Docker volume (`/app/uploads/`), not cloud storage (no S3 presigned URLs available). HMAC tokens are stateless (no DB lookup), expire automatically, and never expose the real filesystem path. The server-side derivation ensures path traversal is structurally impossible. Validity is 15 minutes per spec (SC-3, FR-05).

**Alternatives considered**:
- Short-lived JWT: more bytes, same security — HMAC is simpler for this use case
- Nginx X-Accel-Redirect with token auth: adds nginx dependency; current deployment has no nginx (FastAPI serves static files directly)
- Time-limited API key scope extension: would couple file access to the integration key, complicating revocation

---

## Decision 3: Per-Key Rate Limiting

**Decision**: Use `slowapi` (already in requirements) with a custom key function that extracts the integration API key prefix from the `Authorization` header. Limit: 60 requests/minute per key. Limit value stored in `app_config` under key `integration.rate_limit_per_minute` so it is tunable without a deploy.

**Why**: slowapi is already installed and used on the expense upload endpoints. Reusing it avoids a new dependency. A custom key function (instead of IP-based limiting) ties the rate limit to the credential, which is correct for API key auth — callers behind NAT or CDN would otherwise share an IP-based bucket.

**Alternatives considered**:
- Redis-backed rate limiting: no Redis in the stack; adds infrastructure overhead
- Application-level counter in the `integration_api_keys.request_count` column: not thread-safe for distributed deployments without locking; wrong abstraction (request_count is a metric, not an enforcement mechanism)

---

## Decision 4: Database Read-Only Role

**Decision**: Create a PostgreSQL role `pillars_integration_ro` with `GRANT SELECT` on `expenses`, `employees`, `corrections`, `ai_usage_log`. The role is created in migration 007 using raw SQL via `op.execute()`. The integration repository uses the normal application DB session (same `PILLARS_DATABASE_URL`) but all queries are SELECT-only ORM queries — no INSERT/UPDATE/DELETE. The role itself is a defence-in-depth measure: even if the integration service code is exploited, the DB credential it uses cannot mutate data.

**Note**: Since the application connects to PostgreSQL as a single user (`fet_user`), the read-only role is an additional named role that the DBA (or migration) grants to the integration context. In practice, for Docker Compose single-user setups, the role is created in the migration and the application code enforces SELECT-only at the ORM layer. The role exists for future connection segregation.

**Why**: FR-11 and the spec's Assumptions section both require this. It satisfies OWASP API8 (Security Misconfiguration) and is aligned with Principle 7's defence-in-depth requirement.

---

## Decision 5: Google Sheets Reference Integration

**Decision**: A standalone Python script at `backend/scripts/google_sheets_sync.py`. Uses `google-auth` + `gspread` libraries. Supports two credential modes, in order of preference:
1. Service account key file (path from env var `GOOGLE_SERVICE_ACCOUNT_JSON`)
2. OAuth2 user credentials from `google.oauth2.credentials.Credentials` stored as JSON (path from env var `GOOGLE_OAUTH2_CREDENTIALS_JSON`)

Required env vars: `INTEGRATION_API_KEY`, `INTEGRATION_API_BASE_URL`, `GOOGLE_SHEET_ID`, and one of the credential env vars above. The script fetches expenses since a `--since` date, maps to rows, deduplicates by UUID against existing sheet content, and appends new rows only.

**Why**: The spec (FR-14) explicitly requires using the Google account already authenticated on the server. A service account key is the most portable form (no interactive OAuth redirect needed on a server). The fallback to user credentials handles the case where only OAuth tokens exist. `gspread` is the standard Python library for Google Sheets — well-maintained, minimal, widely used.

**Packages to add to `backend/requirements.txt`**:
```
google-auth>=2.29.0
gspread>=6.1.0
```

**Alternatives considered**:
- Google Sheets API directly via `httpx`: more control but far more boilerplate
- Using the admin panel to trigger the script: out of scope for this feature

---

## Decision 6: Admin Panel Integration Section

**Decision**: Add a new page `IntegrationsPage.tsx` to the existing lazy-loaded admin module at `src/admin/pages/IntegrationsPage.tsx`. Register it in `AdminApp.tsx` and add a sidebar entry to `AdminSidebar.tsx`. The page uses the existing `adminApiClient` for all API calls. No new admin auth context is needed.

**Why**: The spec (FR-10) requires admin key management in the admin panel. The existing admin module pattern (lazy-loaded, adminApiClient, existing components like AdminTable/AdminCard/AdminBadge) can handle this with minimal surface area. No separate admin app is created.

---

## Decision 7: Integration Middleware Isolation

**Decision**: Create `backend/app/dependencies/integration_auth.py` with a `get_integration_key` FastAPI dependency. This dependency: reads `Authorization: Bearer <key>` header, hashes it (SHA-256), looks up the hash in `integration_api_keys` where `revoked_at IS NULL` and (`expires_at IS NULL` OR `expires_at > now()`), uses `hmac.compare_digest` for constant-time comparison, and returns the `IntegrationApiKey` ORM object on success. It raises `HTTPException(401)` with a generic message on any failure.

This dependency is entirely separate from `get_current_employee` and `get_current_admin`. It shares no code paths, no rate-limit counters, and no audit tables with the employee/admin auth flows. Integration API failures MUST NOT affect the `rate_limit_attempts` table or employee `failed_login_count`.

**Why**: FR-09 mandates complete isolation. Sharing any middleware state with employee auth would violate this requirement and could introduce security cross-contamination.

---

## New Environment Variables Required

None mandatory. The following are optional for the Google Sheets script only:

```
GOOGLE_SERVICE_ACCOUNT_JSON=/path/to/service-account.json
GOOGLE_OAUTH2_CREDENTIALS_JSON=/path/to/oauth-credentials.json
GOOGLE_SHEET_ID=<spreadsheet_id>
INTEGRATION_API_KEY=<key_for_script>
INTEGRATION_API_BASE_URL=https://omarahmedayoub.xyz
```
