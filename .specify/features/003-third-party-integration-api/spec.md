# Feature Specification: Third-Party Integration API

**Feature ID**: 003
**Branch**: feat/003-third-party-integration-api
**Created**: 2026-05-05
**Last Updated**: 2026-05-05
**Status**: Revised — Bug fixes added (2026-05-05)

---

## Summary

A secure, read-only export API that allows authorized external systems (accounting platforms, CRM tools, ERPs, and other business applications) to retrieve fully enriched expense records that are already synced and persisted in the server database. Each record exposes the complete structured expense data extracted by AI, time-limited signed URLs for the original audio and image files, all AI and user correction metadata, and timestamps. Security follows current industry best practices (OWASP API Security Top 10, 2023 edition). A reference integration with Google Sheets — using the Google account already authenticated on this server — validates the full data flow end-to-end during testing. The integration API does not interfere with the existing mobile app or admin panel flows.

---

## Problem Statement

Pillars Voice Ops captures and validates expense data but has no pathway to push that data into the downstream financial and operational systems that organizations depend on (e.g., accounting software, ERP platforms, CRM deal tracking). Currently, coordinators or administrators must re-enter approved expenses manually into those systems, which introduces duplicate effort, transcription errors, and delays. There is no structured, machine-readable export that an external system can consume autonomously.

---

## Goals

- Enable external systems to pull finalized, database-persisted expense records with all associated data via a programmatic interface
- Apply globally recognized API security best practices (OWASP API Security Top 10, 2023) to protect the database and the integration surface
- Ensure the integration API is isolated from existing app-to-server and admin-panel workflows — no shared session tokens, no changes to existing endpoints
- Provide enough metadata for external systems to deduplicate records they have already ingested
- Allow administrators to issue and revoke API credentials without developer involvement
- Validate the full integration pipeline using Google Sheets (via the Google account already connected on the server) as the reference consumer during testing
- Deliver records that are self-contained and complete so that downstream systems require no follow-up calls to reconstruct the full expense

---

## Known Bugs Being Fixed in This Feature

Three bugs were discovered during analysis of the existing expense sync flow. They are fixed as part of this feature's implementation because they directly affect the correctness of the data visible through the integration API.

### Bug 1 — Double-Submit 409 Treated as Sync Failure

**Where**: `src/hooks/useSyncService.ts` (sync error handler) and `backend/app/routers/expenses.py` (POST handler)

**What happens**: If a `POST /api/expenses` request is sent for an expense whose `device_uuid` already exists on the server (e.g., two browser tabs, a network retry after a timeout where the first request succeeded), the server correctly returns `409 Conflict`. However, the client sync service treats any non-2xx response as a failure, increments the retry counter, and eventually marks the expense `permanently_failed` — even though the data was successfully persisted on the first request.

**Fix**: The client sync service MUST treat a `409 Conflict` response from `POST /api/expenses` as a success. The expense MUST be marked `synced` locally with the same outcome as a `201 Created`. This makes the POST endpoint idempotent from the client's perspective, which is correct behavior for an offline-first sync system.

### Bug 2 — Orphaned Audio File on Extension Change

**Where**: `backend/app/services/expense_service.py` (`update_expense` function)

**What happens**: When a user re-submits an expense with a new audio recording that has a different file extension (e.g., the first upload was `.webm`, the replacement is `.mp4`), the server writes the new audio file to a new path and updates `audio_path` in the database. The old file at the old path is never deleted. Over time, orphaned audio files accumulate on the server filesystem.

**Fix**: Before writing a new audio file during `PUT /api/expenses/{device_uuid}`, the service MUST check whether an existing `audio_path` is recorded on the expense. If it is, and the old path differs from the new path (i.e., the extension changed), the old file MUST be deleted from the filesystem before the new file is written. Deletion failures MUST be logged as warnings but MUST NOT abort the update transaction.

### Bug 3 — Status Name Mismatch Between Client and Integration API Spec

**Where**: `backend/app/models/expense.py` (`ExpenseStatus` enum) vs. the integration API spec (FR-06) and `src/hooks/useSyncService.ts`

**What happens**: The server's `ExpenseStatus` enum contains `pending`, `processing`, `completed`, `failed`. The client's local IndexedDB uses a separate set of statuses: `pending_sync`, `synced`, `error`, `permanently_failed`. The integration API spec (FR-06) refers to exposing only expenses with `synced` status — but `synced` does not exist on the server; the equivalent server-side terminal success state is `completed`.

**Fix**: The integration API MUST filter on server-side status `completed` (not `synced`) when querying the database. The spec language in FR-06 and all references to "synced status" in the context of server-side filtering are updated accordingly. The client-side `synced` status in IndexedDB remains unchanged — it is a local concept only.

---

## Out of Scope

- Writing data back into Pillars Voice Ops from external systems (read-only integration only)
- Real-time push/webhook delivery (pull-based polling API only in this feature)
- Any connector beyond the Google Sheets reference integration used for testing
- Changes to the mobile app UI or the admin panel UI beyond the credential management screens that admins need to issue API keys
- Transformation or mapping of Pillars categories to third-party category codes (the consumer is responsible for field mapping)
- Bulk audio/image download beyond per-record signed URL access

---

## User Scenarios & Testing

### Scenario 1 — Admin issues an API key for an integration partner

**Given** an administrator is logged into the admin panel  
**When** they navigate to the Integrations section and create a new API key with a label (e.g., "Google Sheets Test")  
**Then** the key is displayed once in full (for copy-paste) and stored as a hashed credential; the admin can see the key label, creation date, and last-used timestamp in future visits but cannot retrieve the raw key again

### Scenario 2 — External system polls for new expenses

**Given** the external system holds a valid API key  
**When** it calls the expenses list endpoint with an optional `since` cursor (ISO 8601 timestamp or opaque page token from a previous response)  
**Then** it receives a paginated list of synced expense records created or updated after the cursor, each containing all structured fields, file URLs, AI metadata, and correction history

### Scenario 3 — External system fetches a single expense record

**Given** the external system holds a valid API key and a known expense UUID  
**When** it calls the single-expense endpoint  
**Then** it receives the complete expense record including a time-limited signed URL for the audio file (if present) and a time-limited signed URL for the receipt image (if present)

### Scenario 4 — Unauthorized access is rejected

**Given** a request arrives with a missing, malformed, or revoked API key  
**When** the integration endpoint processes the request  
**Then** it returns a generic 401 error response (no diagnostic detail that aids enumeration) and logs the attempt; no expense data is exposed

### Scenario 5 — Admin revokes an API key

**Given** an administrator revokes a key from the admin panel  
**When** the external system subsequently calls the API with that key  
**Then** all requests are rejected immediately; no grace period is provided

### Scenario 6 — Integration API has no effect on mobile app or admin sessions

**Given** a coordinator is recording an expense and an external system is simultaneously polling the integration API  
**When** both requests reach the server concurrently  
**Then** neither request interferes with the other; mobile auth tokens and admin session tokens are entirely separate from integration API keys

### Scenario 7 — Google Sheets reference integration (end-to-end test)

**Given** the Google account connected on the server has been granted write access to a designated test Google Sheet, and the integration API key has been configured in the test script  
**When** the reference integration script runs (manually or in CI)  
**Then** it fetches all synced expenses from the API since a given date, maps each record to a row in the sheet, and appends them without duplicates; the sheet reflects the correct values for amount, vendor, category, employee, date, and correction status

### Scenario 9 — Double-submit is handled idempotently (Bug 1)

**Given** a coordinator submits an expense and the network drops after the server accepted the request but before the client received the 201 response  
**When** the client retries and sends the same `POST /api/expenses` again with the same `device_uuid`  
**Then** the server returns `409 Conflict`, the client treats it as a success, marks the expense `synced` locally, and does not increment the retry counter or enter the error backoff cycle

### Scenario 10 — Re-recording cleans up the old audio file (Bug 2)

**Given** a coordinator submitted an expense with a `.webm` audio file that has been synced  
**When** they re-record and re-submit the same expense with a new `.mp4` audio file  
**Then** the server stores the new `.mp4` file, updates the database record with the new path, and deletes the old `.webm` file from the filesystem; no orphaned files remain

### Scenario 11 — Database is not directly accessible from the integration surface

**Given** a caller authenticates successfully with a valid API key  
**When** they interact with the integration API  
**Then** they can only read the data the API explicitly exposes; no raw SQL execution, no schema discovery, no access to tables beyond the integration projection is possible

---

## Functional Requirements

### FR-01 — API Key Management (Admin)
Administrators MUST be able to create named API credentials (label, optional expiry date) from within the admin panel. The system MUST display the raw key exactly once at creation and store only an irreversible hash (SHA-256 of a cryptographically random 32-byte value). Administrators MUST be able to list all keys (label, creation date, optional expiry, last-used timestamp, active/revoked status) and revoke any key immediately.

### FR-02 — API Key Authentication (OWASP API1, API2)
Every integration API request MUST be authenticated via a long-lived API key transmitted in the `Authorization: Bearer <key>` header. API keys MUST be distinct credential objects — they MUST NOT reuse or share the JWT mechanism used by the mobile app or admin panel. The authentication check MUST run in constant time (timing-safe comparison) to prevent timing-based key enumeration.

### FR-03 — Expense List Endpoint
The API MUST expose a paginated endpoint (`GET /api/integration/v1/expenses`) that returns synced expense records. The caller MUST be able to filter by a `since` parameter (ISO 8601 timestamp) to retrieve only records created or last modified after a given point. The response MUST include a `next_cursor` value when additional pages exist and indicate when the result set is complete.

### FR-04 — Single Expense Endpoint
The API MUST expose an endpoint (`GET /api/integration/v1/expenses/{uuid}`) that returns a single expense record by UUID. If the record does not exist or has not reached synced status, the endpoint MUST return a 404 with no additional detail about why (to prevent record existence enumeration).

### FR-05 — Complete Record Payload
Each expense record in the API response MUST include:
- Expense UUID and creation/update timestamps
- Employee identifier (UUID and display name) who submitted the expense
- All structured fields from the review form: amount (numeric), currency, vendor name, category, description, date of expense, "own money" flag
- AI-extracted values for each field alongside the final human-confirmed values (to let consumers know which fields were corrected)
- Count of corrections made by the user before submission
- A time-limited signed URL for the audio recording (if audio was captured), valid for at least 15 minutes
- A time-limited signed URL for the receipt image (if an image was captured), valid for at least 15 minutes
- Sync status and sync timestamp
- AI model identifiers and token counts used for transcription and extraction
- The raw transcription text produced by the AI before extraction

### FR-06 — Filtering — Completed Expenses Only (OWASP API3)
The integration API MUST expose only expenses that have reached `completed` status on the server (the terminal success state after the expense has been accepted and processed). Expenses in `pending`, `processing`, or `failed` server-side states MUST NOT appear in the integration API response. The query issued against the database MUST filter on status server-side — no post-fetch filtering that could be bypassed. Note: `completed` (server) maps to `synced` (client IndexedDB) — these are separate status namespaces.

### FR-07 — Rate Limiting (OWASP API4)
Integration API endpoints MUST be subject to per-key rate limiting enforced server-side before any database query is executed. Requests that exceed the limit MUST receive a `429 Too Many Requests` response with a `Retry-After` header. Default limits: 60 requests per minute per key. Limits MUST be configurable via `app_config` without a code deploy.

### FR-08 — Audit Logging (OWASP API9)
Every integration API request (successful or rejected) MUST be recorded in the admin audit log with: key label (never the raw key), endpoint called, HTTP status returned, timestamp, source IP, and record count returned (for list calls). Logs MUST be append-only and not modifiable via the integration API.

### FR-09 — No Interference with Existing Auth Flows
Integration API keys MUST be processed by middleware that is completely separate from the existing employee JWT middleware and admin JWT middleware. A failed or invalid integration request MUST NOT affect rate-limit counters for employee or admin auth, and MUST NOT trigger employee account lockout logic.

### FR-10 — Admin Panel Visibility
The admin panel MUST include an "Integrations" section where administrators can perform all key management operations defined in FR-01. The section MUST show API usage statistics (requests per day, last-used time) for each key.

### FR-11 — Database Protection (OWASP API8)
All database queries issued by the integration layer MUST use parameterized queries via the ORM — no raw SQL string construction. The database user credential used by the API MUST have only SELECT permission on the tables the integration projection reads; it MUST NOT have INSERT, UPDATE, DELETE, or DDL rights on those tables. This is enforced at the PostgreSQL role level, not only in application code.

### FR-12 — Input Validation (OWASP API6)
All query parameters (`since`, `page`, `page_size`, `uuid`) MUST be validated server-side before reaching the database layer. Invalid formats MUST return a 422 with a safe error message (no stack traces or internal paths). The `uuid` path parameter MUST be validated as a well-formed UUID before any DB query runs.

### FR-13 — Response Security Headers
All integration API responses MUST include: `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and `Strict-Transport-Security` (HSTS, inheriting the server-wide TLS policy). Responses MUST NOT include headers that reveal server internals (e.g., `X-Powered-By`, framework version headers).

### FR-14 — Google Sheets Reference Integration (Test Validation)
A reference integration script MUST be provided that uses the Google account already authenticated on the server to write synced expense records into a designated Google Sheet. The script MUST:
- Authenticate with the Google Sheets API using the server's existing Google credentials (OAuth 2.0 service account or stored user credentials — whichever is available)
- Call the Pillars integration API with a valid API key to fetch expenses since a configurable date
- Map each expense record to a row: UUID, date, employee name, vendor, category, amount, currency, own-money flag, AI-corrected fields (yes/no), sync timestamp
- Append only new rows (deduplicate by UUID against existing sheet content)
- Be runnable manually by an administrator as a standalone script; not require installation of new system dependencies beyond what is already present
- Serve as the acceptance test for the integration API's end-to-end correctness

---

## Key Entities

### IntegrationApiKey
- `id` (UUID, primary key)
- `label` (string — human-readable name for the key)
- `key_hash` (string — SHA-256 of the raw API key; raw key never stored)
- `key_prefix` (string — first 8 characters of the raw key, stored in clear for display)
- `created_by` (FK → employees, admin who created the key)
- `created_at` (timestamp)
- `expires_at` (timestamp, nullable — null means no expiry)
- `last_used_at` (timestamp, nullable)
- `revoked_at` (timestamp, nullable — null means active)
- `request_count` (integer — running total of authenticated requests)

### ExpenseIntegrationRecord (view / projection)
Not a new table — a structured projection of the existing `expenses`, `corrections`, `employees`, and `ai_usage_log` tables, read via a dedicated read-only database role and exposed through the integration API layer only.

---

## Security Model (OWASP API Security Top 10, 2023)

| Threat | Mitigation |
|---|---|
| API1 — Broken Object Level Authorization | Synced-only filter enforced in DB query; UUID validated before any lookup |
| API2 — Broken Authentication | Constant-time key comparison; keys stored as SHA-256 hashes; no key reuse with app/admin JWTs |
| API3 — Broken Object Property Level Authorization | Response schema explicitly allowlists fields; no wildcard ORM serialization |
| API4 — Unrestricted Resource Consumption | Per-key rate limiting (60 req/min); max page size 200; enforced before DB query |
| API5 — Broken Function Level Authorization | Integration endpoints are on a separate route prefix (`/api/integration/v1/`) behind dedicated middleware |
| API6 — Unrestricted Access to Sensitive Business Flows | Input validation on all params; 422 on malformed input with no internals in error body |
| API7 — Server-Side Request Forgery | No user-controlled URLs are fetched server-side; signed URLs are generated server-side only |
| API8 — Security Misconfiguration | ORM parameterized queries only; PostgreSQL read-only role; security headers on all responses |
| API9 — Improper Inventory Management | All endpoints versioned under `/v1/`; audit log captures every call |
| API10 — Unsafe Consumption of APIs | Google Sheets script validates API responses before writing; handles partial failures gracefully |

---

## Success Criteria

1. An external system can retrieve all synced expenses recorded within any date range without manual administrator involvement
2. A new integration credential can be created and ready for use in under 2 minutes of admin action
3. A revoked credential is rejected within one request of revocation — no caching delay
4. Retrieving a page of 50 expense records (including signed file URLs) completes in under 3 seconds under normal load
5. Zero synced expense records are accessible without a valid, active API key
6. The mobile app's recording and sync flow is unaffected by concurrent integration API traffic — no increase in error rates, no auth token conflicts
7. Every integration API call appears in the admin audit log within 5 seconds of the request completing
8. Administrators can identify which integration key last accessed the API and when, without developer assistance
9. The Google Sheets reference integration script successfully populates a Google Sheet with all synced expenses, with no duplicate rows, after a single run
10. A penetration simulation (manual or automated) against the integration endpoints reveals no exposure of data beyond what is explicitly returned in the defined response schema
11. A double-submitted expense (same `device_uuid`, sent twice) results in exactly one database record and the expense is marked `synced` on the client — no `permanently_failed` state, no retry loop
12. After a re-upload of an expense with a new audio file of a different format, the server filesystem contains exactly one audio file for that expense — no orphaned files from prior uploads

---

## Assumptions

- **Data source**: The integration API reads exclusively from the server-side PostgreSQL database. It does not re-process audio, re-call the AI pipeline, or reconstruct data from the mobile app's IndexedDB.
- **Google credentials**: The server already has a Google account authenticated and accessible (OAuth 2.0 tokens or a service account key file). The reference integration script will use whichever credential type is available. If both are present, service account credentials are preferred.
- **File storage**: Audio and image files are stored on the server filesystem. Signed URLs are time-limited pre-authenticated server-generated links, not cloud-storage presigned URLs.
- **Currency**: Amount is stored as a numeric value; currency defaults to EGP unless AI extraction produced a different value. The API exposes stored values without conversion.
- **Pagination**: Default 50 records per page; maximum 200 per page.
- **Signed URL validity**: 15 minutes. Consumers should re-fetch the record if they need a fresh URL.
- **API key format**: 32-byte cryptographically random value, base64url-encoded (43 characters). SHA-256 of this value is stored.
- **PostgreSQL role**: A dedicated `pillars_integration_ro` database role with SELECT-only grants on the relevant tables will be created as part of this feature's migration.
- **The admin panel for key management** will be added as a new section within the existing admin dashboard (lazy-loaded admin module) — no separate admin app is created.

---

## Dependencies

- Existing `expenses`, `corrections`, `employees`, `ai_usage_log`, `admin_audit_log` tables (all available)
- Existing admin panel module (lazy-loaded `/admin/*`) for the Integrations UI section
- File serving infrastructure (audio and image files accessible by the backend at known paths)
- Existing admin JWT middleware for protecting the key-management admin endpoints
- Google account credentials already present on the server (for the reference integration test script)
- `google-auth` and `gspread` Python libraries (or equivalent) for the Google Sheets script — to be added to backend dependencies

---

## Constraints (Constitutional Compliance)

- **P5 (Tech Stack)**: New backend table uses `Mapped[]` / `mapped_column()` SQLAlchemy 2.0 style; new migration via Alembic async; Pydantic V2 schemas only
- **P6 (Layered Architecture)**: Integration router → integration service → integration repository; no reverse imports
- **P7 (Security by Default)**: API keys stored as SHA-256 hashes only; constant-time comparison; per-key rate limiting; all requests audit-logged; read-only PostgreSQL role; OWASP API Security Top 10 (2023) addressed explicitly
- **P9 (Runtime Configurability)**: Per-key rate limit values and signed URL validity duration configurable via `app_config`
