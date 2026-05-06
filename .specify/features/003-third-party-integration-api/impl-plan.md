# Implementation Plan: Third-Party Integration API

**Feature**: 003-third-party-integration-api
**Date**: 2026-05-05
**Spec**: [spec.md](./spec.md)
**Research**: [research.md](./research.md)
**Data Model**: [data-model.md](./data-model.md)
**API Contracts**: [contracts/api-surface.md](./contracts/api-surface.md)

---

## Constitution Check

| Principle | Applies | Status | Notes |
|-----------|---------|--------|-------|
| P1 Offline-First | Partial | Compliant | Bug 1 fix ensures 409 from POST is treated as sync success — preserves offline-first data integrity |
| P2 Voice-First UX | No | N/A | Integration API is server-to-server; no UI changes affect recording flow |
| P3 Bilingual RTL | Partial | Compliant | Admin Integrations page uses `t()` and logical properties per existing admin conventions |
| P4 AI as Assistive | No | N/A | API reads AI-extracted data but does not invoke the AI pipeline |
| P5 Constitutional Tech Stack | Yes | Compliant | `Mapped[]`/`mapped_column()` ORM; Alembic async migration; Pydantic V2 schemas; `google-auth`/`gspread` are script-only additions |
| P6 Layered Architecture | Yes | Compliant | Integration router → integration service → integration repository; no reverse imports |
| P7 Security by Default | Yes | Compliant | HMAC constant-time comparison; SHA-256 key storage; per-key rate limiting; read-only DB role; OWASP Top 10 mapped; all requests audit-logged |
| P8 Sunlight-Readable UI | Partial | Compliant | Admin Integrations page inherits existing AdminCard/AdminTable styles; 7:1 contrast maintained |
| P9 Runtime Configurability | Yes | Compliant | `integration.rate_limit_per_minute` and `integration.signed_url_ttl_minutes` in `app_config` |
| P10 Progressive AI Improvement | No | N/A | Integration API exposes corrections data (read) but does not change the capture/correction flow |

**Gate result**: PASS — no constitutional violations.

---

## Technical Context

| Item | Decision |
|------|----------|
| API key format | `secrets.token_urlsafe(32)` → 43-char base64url; SHA-256 hash stored |
| Signed URL mechanism | HMAC-SHA256 token: `{uuid}:{file_type}:{expiry_ts}` signed with `PILLARS_SECRET_KEY` |
| Rate limiting | slowapi, custom key function on API key prefix; default 60 req/min |
| DB read-only role | `pillars_integration_ro` created in migration 007 |
| Google Sheets auth | `google-auth` service account (primary) → OAuth2 user credentials (fallback) |
| Admin UI | New page in existing lazy-loaded `/admin/*` module |
| Integration middleware | Separate FastAPI dependency — no shared state with employee/admin auth |
| New migration | 007 — creates `integration_api_keys` table + PostgreSQL read-only role |
| Cursor pagination | base64url-encoded JSON `{"updated_at": "<ISO>", "id": "<uuid>"}` for stable ordering |

---

## Phase 0: Bug Fixes

Fix the three bugs documented in the spec before any new code is written. These are isolated changes to existing files.

### Task 0.1 — Bug 1: Treat 409 as Sync Success (`src/hooks/useSyncService.ts`)

**File**: `src/hooks/useSyncService.ts`

In the expense sync error handler (around line 49–76), detect `409 Conflict` from `POST /api/expenses`:

```typescript
} catch (err: any) {
  // Bug 1 fix: 409 on POST = expense already exists on server = success
  if (!expense.synced_at && err?.status === 409) {
    await db.expenses.update(expense.id!, {
      status: 'synced',
      synced_at: new Date(),
      retry_count: expense.retry_count,  // do not increment
    });
    return;
  }
  // ... existing retry/error logic unchanged
}
```

**Test**: Record an expense, mark it `pending_sync`, manually insert a server record with the same `device_uuid`, trigger sync, verify local status becomes `synced` not `permanently_failed`.

---

### Task 0.2 — Bug 2: Delete Old Audio on Extension Change (`backend/app/services/expense_service.py`)

**File**: `backend/app/services/expense_service.py`, `update_expense()` function.

Before writing the new audio file, check for a path change:

```python
if audio_file:
    Path("/app/uploads/audio").mkdir(parents=True, exist_ok=True)
    audio_ext = Path(audio_file.filename).suffix
    new_audio_path = f"/app/uploads/audio/{device_uuid}{audio_ext}"
    # Bug 2 fix: delete old file if extension changed
    if existing.audio_path and existing.audio_path != new_audio_path:
        try:
            Path(existing.audio_path).unlink(missing_ok=True)
        except OSError as e:
            logger.warning("old_audio_delete_failed", path=existing.audio_path, error=str(e))
    content = await audio_file.read()
    with open(new_audio_path, "wb") as f:
        f.write(content)
    written_files.append(new_audio_path)
    existing.audio_path = new_audio_path
```

**Test**: Upload an expense with `.webm` audio, then PUT with `.mp4` audio. Verify old `.webm` file is deleted and only `.mp4` remains.

---

### Task 0.3 — Bug 3: Verify FR-06 Already Correct in Codebase

Bug 3 was a spec error (FR-06 referenced `synced` instead of `completed`). The spec is already corrected. No code change required — the `update_expense()` service already sets `status = ExpenseStatus.pending` on update; the integration filter on `completed` will be implemented in Phase 2 correctly. Confirm that `ExpenseStatus.completed` is the correct enum value to filter on when writing the integration repository.

---

## Phase 1: Database & Model

### Task 1.1 — SQLAlchemy Model (`backend/app/models/integration_api_key.py`)

Create the `IntegrationApiKey` model using `Mapped[]`/`mapped_column()` per P5/P6 conventions. See `data-model.md` for the full column definition.

Import `Base` from `app.models.base`. Add `IntegrationApiKey` to `backend/app/models/__init__.py`.

---

### Task 1.2 — Alembic Migration 007 (`backend/alembic/versions/007_integration_api_keys.py`)

```python
def upgrade() -> None:
    op.create_table(
        "integration_api_keys",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("label", sa.String(100), nullable=False),
        sa.Column("key_hash", sa.String(64), unique=True, nullable=False),
        sa.Column("key_prefix", sa.String(8), nullable=False),
        sa.Column("created_by", sa.Integer, sa.ForeignKey("employees.id"), nullable=False),
        sa.Column("created_at", sa.TIMESTAMP(timezone=True), server_default=sa.func.now()),
        sa.Column("expires_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("request_count", sa.BigInteger, nullable=False, server_default="0"),
    )
    op.create_index("ix_integration_api_keys_key_hash", "integration_api_keys", ["key_hash"], unique=True)
    op.create_index("ix_integration_api_keys_created_by", "integration_api_keys", ["created_by"])
    # Read-only role (idempotent)
    op.execute("""
        DO $$ BEGIN
            CREATE ROLE pillars_integration_ro NOLOGIN;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
    """)
    op.execute("GRANT SELECT ON expenses, employees, corrections, ai_usage_log TO pillars_integration_ro")
```

---

### Task 1.3 — Pydantic Schemas (`backend/app/schemas/integration.py`)

Create Pydantic V2 schemas (all use `model_config = ConfigDict(from_attributes=True)`):

- `IntegrationKeyCreate(label: str, expires_at: datetime | None = None)`
- `IntegrationKeyCreated(id, label, raw_key, key_prefix, created_at, expires_at)`
- `IntegrationKeyPublic(id, label, key_prefix, created_at, expires_at, last_used_at, revoked_at, request_count, is_active: bool)`
- `CorrectionRecord(field_name, ai_value, human_value, corrected_at)`
- `AiUsageRecord(transcription_model, extraction_model, prompt_tokens, completion_tokens)`
- `EmployeeSummary(id, name)`
- `ExpenseIntegrationRecord(uuid, created_at, updated_at, synced_at, employee, amount, currency, vendor, category, notes, own_money, status, raw_transcription, ai_extracted: dict, corrections_count, corrections, ai_usage, audio_url, image_url)`
- `IntegrationExpenseList(items, next_cursor: str | None, total: int)`

---

## Phase 2: Backend — Integration API

### Task 2.1 — Integration Repository (`backend/app/repositories/integration_repo.py`)

All methods are async, SELECT-only ORM queries.

```python
async def get_expenses_page(
    db: AsyncSession,
    since: datetime | None,
    cursor: dict | None,
    page_size: int,
) -> tuple[list[Expense], int]:
    """Returns (expenses, total_count). Filters status = 'completed'."""

async def get_expense_by_uuid(db: AsyncSession, uuid: str) -> Expense | None:
    """Returns expense only if status = 'completed'."""

async def get_corrections_for_expense(db: AsyncSession, expense_id: int) -> list[Correction]:

async def get_ai_usage_for_expense(db: AsyncSession, expense_id: int) -> AiUsageLog | None:
```

All queries must filter `Expense.status == ExpenseStatus.completed` — never post-filter in service layer (FR-06).

---

### Task 2.2 — Integration Auth Dependency (`backend/app/dependencies/integration_auth.py`)

```python
async def get_integration_key(
    authorization: str = Header(...),
    db: AsyncSession = Depends(get_db),
) -> IntegrationApiKey:
    """
    Extracts Bearer token, SHA-256 hashes it, looks up in DB.
    Uses hmac.compare_digest for constant-time comparison.
    Raises HTTP 401 with generic message on any failure.
    Does NOT touch rate_limit_attempts or employee.failed_login_count.
    """
```

---

### Task 2.3 — Signed URL Utility (`backend/app/services/signed_url.py`)

```python
def generate_signed_url(base_url: str, expense_uuid: str, file_type: str, ttl_minutes: int) -> str:
    """Generates HMAC-SHA256 token for file serving endpoint."""

def verify_signed_token(token: str) -> tuple[str, str]:
    """Returns (expense_uuid, file_type) or raises ValueError if invalid/expired."""
```

Token format: `base64url({uuid}:{file_type}:{expiry_unix}).{hmac_signature}`. HMAC key: `PILLARS_SECRET_KEY`.

---

### Task 2.4 — Integration Service (`backend/app/services/integration_service.py`)

Orchestrates: calls repo → maps to Pydantic schema → generates signed URLs → builds paginated response.

```python
async def list_expenses(db, since, cursor, page_size, base_url) -> IntegrationExpenseList:

async def get_expense(db, uuid, base_url) -> ExpenseIntegrationRecord | None:

def build_expense_record(expense, corrections, ai_usage, base_url) -> ExpenseIntegrationRecord:
    """Maps ORM objects to the integration schema. Generates signed URLs for audio/image."""
```

Cursor encoding: base64url-encode `{"updated_at": expense.updated_at.isoformat(), "id": str(expense.id)}` for the last item in the page.

---

### Task 2.5 — Integration Router (`backend/app/routers/integration.py`)

```python
router = APIRouter(prefix="/api/integration/v1")

@router.get("/expenses", response_model=IntegrationExpenseList)
@limiter.limit("integration_rate_limit")  # custom key fn on API key
async def list_expenses_endpoint(...):

@router.get("/expenses/{uuid}", response_model=ExpenseIntegrationRecord)
@limiter.limit("integration_rate_limit")
async def get_expense_endpoint(...):

@router.get("/files/{token}")
async def serve_file_endpoint(...):
    """No API key required. Validates HMAC token. Streams file."""
```

Each endpoint appends an audit row to `admin_audit_log` after serving the response (key label, endpoint, status, source IP, record count). Use FastAPI `BackgroundTask` for the audit write so it doesn't block the response.

Register the router in `backend/app/main.py`.

---

### Task 2.6 — Security Headers Middleware

Add a FastAPI middleware or response hook that injects `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and `Strict-Transport-Security` on all `/api/integration/v1/` responses.

If the app already has a global security headers middleware, extend it to cover the integration prefix. Otherwise create `backend/app/middleware/security_headers.py` targeting the integration prefix only.

---

### Task 2.7 — Rate Limit Configuration in `app_config`

Seed two new config keys (add to CLI seed script or migration data):

| Key | Default | Description |
|-----|---------|-------------|
| `integration.rate_limit_per_minute` | `60` | Requests per minute per API key |
| `integration.signed_url_ttl_minutes` | `15` | Signed URL validity window |

The integration auth dependency reads these from `app_config` at startup (cached).

---

## Phase 3: Admin Key Management API

### Task 3.1 — Admin Integration Repository (`backend/app/repositories/integration_repo.py`)

Extend the same file with write operations (admin only):

```python
async def create_key(db, label, key_hash, key_prefix, created_by, expires_at) -> IntegrationApiKey:

async def list_keys(db) -> list[IntegrationApiKey]:

async def revoke_key(db, key_id: uuid.UUID) -> IntegrationApiKey | None:
    """Sets revoked_at = now(). Returns None if not found or already revoked."""
```

---

### Task 3.2 — Admin Integration Router (`backend/app/routers/admin/integration.py`)

```python
router = APIRouter(prefix="/admin/integration")

@router.post("/keys", response_model=IntegrationKeyCreated, status_code=201)
async def create_key_endpoint(...):
    """Generates raw key, hashes it, stores hash. Returns raw key once."""

@router.get("/keys", response_model=list[IntegrationKeyPublic])
async def list_keys_endpoint(...):

@router.delete("/keys/{key_id}", status_code=204)
async def revoke_key_endpoint(...):
```

All endpoints require admin JWT (existing `get_current_admin` dependency). Register in `backend/app/routers/admin/__init__.py`.

---

## Phase 4: Admin Panel Frontend

### Task 4.1 — Admin API Client Extension (`src/admin/services/adminApiClient.ts`)

Add methods:
```typescript
createIntegrationKey(label: string, expiresAt?: string): Promise<IntegrationKeyCreated>
listIntegrationKeys(): Promise<IntegrationKeyPublic[]>
revokeIntegrationKey(id: string): Promise<void>
```

---

### Task 4.2 — Integrations Page (`src/admin/pages/IntegrationsPage.tsx`)

Layout:
- Header: "Integrations" (i18n key `admin.integrations.title`)
- "Create API Key" button → inline form (label input + optional expiry date)
- On create: show raw key in a one-time copy-to-clipboard dialog with warning "This key will not be shown again"
- Table: columns `Label`, `Key Prefix`, `Created`, `Expires`, `Last Used`, `Requests`, `Status`, `Actions`
- Actions per row: `Revoke` button (confirmation required) — hidden for already-revoked keys
- Use existing `AdminTable`, `AdminCard`, `AdminBadge` components

---

### Task 4.3 — Admin Sidebar and Route Registration

**`src/admin/AdminSidebar.tsx`**: Add entry for "Integrations" (`/admin/integrations`) with a plug/link icon.

**`src/admin/AdminApp.tsx`**: Add route `<Route path="integrations" element={<IntegrationsPage />} />`.

**i18n**: Add keys to `src/admin/i18n/admin-en.json` and `src/admin/i18n/admin-ar.json`:
```json
"admin.integrations.title": "Integrations",
"admin.integrations.create_key": "Create API Key",
"admin.integrations.key_label": "Key Label",
"admin.integrations.expires_at": "Expires At (optional)",
"admin.integrations.copy_key_warning": "Copy this key now — it will not be shown again.",
"admin.integrations.revoke": "Revoke",
"admin.integrations.revoke_confirm": "Revoke this key? All requests using it will be rejected immediately.",
"admin.integrations.status_active": "Active",
"admin.integrations.status_revoked": "Revoked"
```

---

## Phase 5: Google Sheets Reference Integration

### Task 5.1 — Add Dependencies to `backend/requirements.txt`

```
google-auth>=2.29.0
gspread>=6.1.0
```

---

### Task 5.2 — Google Sheets Script (`backend/scripts/google_sheets_sync.py`)

Standalone script. No FastAPI import. Run with `python backend/scripts/google_sheets_sync.py`.

**CLI arguments** (via `argparse`):
- `--since` (ISO 8601 date, optional — defaults to 30 days ago)
- `--sheet-id` (or from `GOOGLE_SHEET_ID` env var)
- `--api-key` (or from `INTEGRATION_API_KEY` env var)
- `--api-base-url` (or from `INTEGRATION_API_BASE_URL` env var)
- `--dry-run` (print rows without writing)

**Logic**:
1. Load Google credentials (service account JSON path from `GOOGLE_SERVICE_ACCOUNT_JSON`, fallback to OAuth2 from `GOOGLE_OAUTH2_CREDENTIALS_JSON`)
2. Open the target Google Sheet via `gspread`
3. Read existing UUIDs from column A to build deduplication set
4. Fetch all expenses from the integration API since `--since`, handling pagination
5. For each new expense (UUID not in deduplication set): append a row with columns: UUID, Date, Employee, Vendor, Category, Amount, Currency, Own Money (Yes/No), AI Corrections Made (Yes/No), Sync Timestamp
6. Report: `N rows appended, M duplicates skipped`

**Error handling**: API errors, Google auth failures, and network timeouts each print a clear error message and exit with non-zero code.

---

### Task 5.3 — Script Documentation (`backend/scripts/README.md`)

Document:
- Required env vars
- How to run: `python backend/scripts/google_sheets_sync.py --since 2026-01-01 --dry-run`
- How to set up a Google service account and share the sheet with the service account email
- How to run inside Docker: `docker compose exec api python /app/scripts/google_sheets_sync.py ...`

---

## Phase 6: Tests

### Task 6.1 — Unit Tests (`backend/tests/unit/test_integration_service.py`)

```
test_signed_url_generates_valid_token
test_signed_url_rejects_expired_token
test_signed_url_rejects_tampered_token
test_build_expense_record_maps_fields_correctly
test_build_expense_record_null_audio_url_when_no_audio
test_cursor_encodes_and_decodes_correctly
```

---

### Task 6.2 — Unit Tests (`backend/tests/unit/test_integration_auth.py`)

```
test_valid_key_is_accepted
test_revoked_key_is_rejected
test_expired_key_is_rejected
test_wrong_key_is_rejected
test_auth_does_not_touch_rate_limit_attempts_table
```

---

### Task 6.3 — Integration Tests (`backend/tests/integration/test_integration_api.py`)

```
test_list_expenses_returns_only_completed
test_list_expenses_since_filter
test_list_expenses_pagination
test_single_expense_returns_correct_payload
test_single_expense_returns_404_for_pending
test_signed_url_serves_audio_file
test_signed_url_rejects_expired
test_rate_limit_returns_429
test_unauthorized_returns_401_generic
test_revoked_key_returns_401
test_audit_log_row_created_per_request
```

---

### Task 6.4 — Integration Tests for Bug Fixes

```
backend/tests/integration/test_expense_update_audio_cleanup.py:
  test_update_with_new_audio_extension_deletes_old_file
  test_update_with_same_audio_extension_keeps_file
  test_update_with_no_new_audio_keeps_existing_file
```

For Bug 1 (frontend), add a test in the existing frontend test suite or document as a manual acceptance test if frontend testing infrastructure is not yet in place.

---

## Execution Order

```
Phase 0 (Bug Fixes — isolated, done first):
  0.1  useSyncService.ts — 409 treated as success
  0.2  expense_service.py — delete old audio on extension change
  0.3  Confirm FR-06 uses 'completed' in integration code (no change needed)

Phase 1 (Database & Model):
  1.1  IntegrationApiKey SQLAlchemy model
  1.2  Migration 007
  1.3  Pydantic schemas

Phase 2 (Integration API — backend):
  2.1  Integration repository (read-only queries)
  2.2  Integration auth dependency
  2.3  Signed URL utility
  2.4  Integration service
  2.5  Integration router + register in main.py
  2.6  Security headers middleware
  2.7  Seed app_config keys

Phase 3 (Admin key management API):
  3.1  Admin integration repository (write operations)
  3.2  Admin integration router

Phase 4 (Admin panel frontend):
  4.1  adminApiClient extension
  4.2  IntegrationsPage component
  4.3  Sidebar + route + i18n

Phase 5 (Google Sheets script):
  5.1  Add dependencies to requirements.txt
  5.2  google_sheets_sync.py script
  5.3  Script README

Phase 6 (Tests):
  6.1  Unit: signed URL + record builder
  6.2  Unit: integration auth
  6.3  Integration: API endpoints
  6.4  Integration: bug fix regressions
```

Tasks within each phase can be parallelised by different agents where there are no intra-phase dependencies (e.g., 2.1 and 2.2 are independent; 2.3 and 2.1 are independent; 2.4 depends on 2.1, 2.2, 2.3).

---

## Definition of Done

- [ ] Bug 1: Sync service treats 409 as success; verified against a server with a pre-existing expense UUID
- [ ] Bug 2: Update with extension change leaves one file on disk; verified with a real PUT request
- [ ] `GET /api/integration/v1/expenses` returns only `completed` expenses, supports `since` and pagination
- [ ] `GET /api/integration/v1/expenses/{uuid}` returns full payload per FR-05 schema; 404 for non-completed
- [ ] `GET /api/integration/v1/files/{token}` serves audio/image; 403 on expired token
- [ ] `POST /admin/integration/keys` creates key; raw key returned once; hash stored
- [ ] `GET /admin/integration/keys` lists keys with usage stats
- [ ] `DELETE /admin/integration/keys/{id}` revokes key; subsequent API request returns 401
- [ ] Per-key rate limiting returns 429 at 61st request within 60 seconds
- [ ] Every integration request (success and failure) appears in `admin_audit_log`
- [ ] Integration auth failures do not increment `rate_limit_attempts` or `failed_login_count`
- [ ] Admin Integrations page shows key list, create form, revoke action; i18n in AR + EN
- [ ] Google Sheets script runs end-to-end; appends rows; skips duplicates on re-run
- [ ] Migration 007 applies cleanly on a fresh DB and on the production DB via `alembic upgrade head`
- [ ] All unit and integration tests pass
- [ ] `npx tsc --noEmit` passes with no new errors
