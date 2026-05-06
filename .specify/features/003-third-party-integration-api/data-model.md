# Data Model: Third-Party Integration API

**Feature**: 003-third-party-integration-api
**Date**: 2026-05-05

---

## Existing Files Modified (Bug Fixes)

### `src/hooks/useSyncService.ts` — Bug 1 fix

**Change**: In the expense sync error handler, detect `409 Conflict` responses from `POST /api/expenses` and treat them as success instead of failure.

Before (current behaviour): any non-2xx status from POST increments `retry_count` and eventually sets `permanently_failed`.

After: if `error.status === 409` on a POST attempt (i.e., `!expense.synced_at`), mark the expense as `synced` with the same outcome as a `201` response. Do not increment `retry_count`.

---

### `backend/app/services/expense_service.py` — Bug 2 fix

**Change**: In `update_expense()`, before writing a new audio file, check whether `existing.audio_path` is set and differs from the new path. If it does, delete the old file from the filesystem before writing the new one. Deletion failure is logged as a warning but does not abort the update.

Added logic (pseudocode):
```python
if audio_file:
    new_audio_path = f"/app/uploads/audio/{device_uuid}{new_ext}"
    if existing.audio_path and existing.audio_path != new_audio_path:
        try:
            Path(existing.audio_path).unlink(missing_ok=True)
        except OSError as e:
            logger.warning("Failed to delete old audio file", path=existing.audio_path, error=str(e))
    # write new file...
```

---

## New Table

### `integration_api_keys` (migration 007)

Stores hashed API credentials for third-party integration consumers.

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | `UUID` | NO | Primary key, server-generated |
| `label` | `VARCHAR(100)` | NO | Human-readable name (e.g., "Google Sheets Test") |
| `key_hash` | `VARCHAR(64)` | NO | SHA-256 hex digest of the raw API key |
| `key_prefix` | `VARCHAR(8)` | NO | First 8 chars of raw key; stored for display identification |
| `created_by` | `INTEGER` | NO | FK → `employees.id` — admin who created the key |
| `created_at` | `TIMESTAMPTZ` | NO | Server default `now()` |
| `expires_at` | `TIMESTAMPTZ` | YES | NULL = no expiry |
| `last_used_at` | `TIMESTAMPTZ` | YES | Updated on each authenticated request |
| `revoked_at` | `TIMESTAMPTZ` | YES | NULL = active; set on revocation |
| `request_count` | `BIGINT` | NO | Default 0; incremented on each authenticated request |

**Indexes**: `key_hash` (unique); `created_by`

**Invariant**: A key is active when `revoked_at IS NULL` AND (`expires_at IS NULL` OR `expires_at > now()`).

---

## Existing Tables — No Schema Changes

The integration API reads from existing tables via SELECT-only queries:

| Table | Fields consumed by integration API |
|-------|------------------------------------|
| `expenses` | All fields; filtered on `status = 'completed'` |
| `employees` | `id`, `name` (employee identity on each expense) |
| `corrections` | `expense_device_uuid`, `field_name`, `ai_value`, `human_value`, `created_at` |
| `ai_usage_log` | `expense_id` (if linked), `model`, `prompt_tokens`, `completion_tokens` |
| `admin_audit_log` | Append-only; integration writes audit rows via the normal app session |

---

## New PostgreSQL Role (migration 007)

```sql
CREATE ROLE pillars_integration_ro NOLOGIN;
GRANT SELECT ON expenses, employees, corrections, ai_usage_log TO pillars_integration_ro;
```

The role is created by the migration. Future connection-pool segregation can assign this role to a dedicated DB user; for now it exists as a named grant for documentation and auditing purposes.

---

## Migration Plan

**Migration 007** (`007_integration_api_keys.py`):

1. Create `integration_api_keys` table with all columns above
2. Create unique index on `key_hash`
3. Create index on `created_by`
4. Create `pillars_integration_ro` role (idempotent: `DO $$ BEGIN CREATE ROLE pillars_integration_ro NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$`)
5. Grant SELECT on relevant tables to the role

---

## SQLAlchemy Model (`backend/app/models/integration_api_key.py`)

Follows project conventions: `DeclarativeBase`, `Mapped[]`, `mapped_column()`, `TimestampMixin` where applicable.

```python
class IntegrationApiKey(Base):
    __tablename__ = "integration_api_keys"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    key_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    key_prefix: Mapped[str] = mapped_column(String(8), nullable=False)
    created_by: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=func.now(), nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(nullable=True)
    last_used_at: Mapped[datetime | None] = mapped_column(nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(nullable=True)
    request_count: Mapped[int] = mapped_column(default=0, nullable=False)
```

---

## Pydantic Schemas (`backend/app/schemas/integration.py`)

All schemas use `ConfigDict(from_attributes=True)` (Pydantic V2). Key schemas:

- `IntegrationKeyCreate` — request: `label`, optional `expires_at`
- `IntegrationKeyCreated` — response at creation (includes raw key once): `id`, `label`, `raw_key`, `key_prefix`, `created_at`, `expires_at`
- `IntegrationKeyPublic` — list/detail (no raw key): `id`, `label`, `key_prefix`, `created_at`, `expires_at`, `last_used_at`, `revoked_at`, `request_count`, `is_active`
- `ExpenseIntegrationRecord` — single expense projection (see FR-05): all required fields, `corrections: list[CorrectionRecord]`, `audio_url: str | None`, `image_url: str | None`
- `IntegrationExpenseList` — paginated response: `items: list[ExpenseIntegrationRecord]`, `next_cursor: str | None`, `total: int`

---

## Entity Relationships

```
employees (1) ──── (many) integration_api_keys   [new]
integration_api_keys ──── (audit) admin_audit_log [via service layer]

expenses (1) ──── (many) corrections              [existing — read-only in integration]
expenses (1) ──── (0..1) ai_usage_log             [existing — read-only in integration]
expenses (many) ──── (1) employees                [existing — read-only in integration]
```

---

## Frontend Local State

No new IndexedDB or localStorage state. The admin Integrations page is server-rendered from the admin API.

The Bug 1 fix changes IndexedDB expense status from `permanently_failed` (incorrect current behaviour) to `synced` (correct) for 409-response cases. No schema changes to the Dexie database.
