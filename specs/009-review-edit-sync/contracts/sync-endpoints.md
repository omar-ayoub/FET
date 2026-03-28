# Contract: Sync API Endpoints

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27

---

## Overview

Three new backend endpoints handle the sync cycle. All require a valid JWT (`Authorization: Bearer <token>`). All are idempotent and safe to retry.

---

## POST /api/expenses

Upload a single expense including audio and image blobs.

### Request

**Content-Type**: `multipart/form-data`

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `audio_blob` | binary | YES | Max 25MB |
| `image_blob` | binary | NO | Max 5MB, JPEG preferred |
| `metadata` | string (JSON) | YES | See schema below |

**`metadata` JSON Schema** (Pydantic `ExpenseUploadMetadata`):
```python
class ExpenseUploadMetadata(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    device_uuid: str                    # UUID v4, unique per device
    employee_id: int
    amount: float | None = None
    currency: str = "EGP"
    vendor: str | None = None
    category: str | None = None
    project: str | None = None
    notes: str | None = None
    raw_transcription: str | None = None
    created_at: datetime
```

### Response

**HTTP 200** (both new record and duplicate):
```json
{
  "id": 101,
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "status": "pending_sync",
  "created": true
}
```

**HTTP 422** — Invalid metadata JSON or missing required field
**HTTP 401** — JWT expired or invalid
**HTTP 429** — Rate limit exceeded (10 req/min per user)

### Idempotency Behavior

- Query `expenses` table by `device_uuid` before insert
- If found: return HTTP 200 with `created: false` and existing record
- If not found: save audio blob to `/app/uploads/audio/{device_uuid}.{ext}`, save image blob to `/app/uploads/images/{device_uuid}.jpg` (if present), insert expense row

### Rate Limit

10 requests/minute per authenticated user.

---

## POST /api/corrections/batch

Upload a batch of correction records.

### Request

**Content-Type**: `application/json`

```python
class CorrectionItem(BaseModel):
    expense_device_uuid: str
    field_name: str            # 'vendor' | 'category' | 'project' | 'amount' | 'notes'
    ai_value: str
    human_value: str
    created_at: datetime

class BatchCorrectionsRequest(BaseModel):
    corrections: list[CorrectionItem]
```

### Response

**HTTP 200**:
```json
{
  "synced_count": 3,
  "skipped_count": 0
}
```

`skipped_count` counts duplicates (same `expense_device_uuid + field_name + ai_value` already in DB).

**HTTP 422** — Invalid request body
**HTTP 401** — JWT expired or invalid

### Idempotency Behavior

Check for existing correction with same `(expense_device_uuid, field_name, ai_value)` before insert. Skip if already exists.

### No Rate Limit

Corrections are small JSON payloads; rate limiting is not applied to this endpoint.

---

## POST /api/glossary/sync

Sync local glossary entries to the backend, applying a merge strategy.

### Request

**Content-Type**: `application/json`

```python
class GlossaryEntrySync(BaseModel):
    field_name: str
    canonical_value: str
    aliases: list[str] = Field(default_factory=list)
    usage_count: int = Field(ge=0)
    last_used_at: datetime

class GlossarySyncRequest(BaseModel):
    entries: list[GlossaryEntrySync]
```

### Response

**HTTP 200**:
```json
{
  "merged_count": 2,
  "created_count": 1
}
```

`merged_count`: entries that existed and were updated.
`created_count`: entries that were new.

**HTTP 422** — Invalid request body
**HTTP 401** — JWT expired or invalid

### Merge Strategy (per entry)

1. Look up by `(field_name, canonical_value)` in `entity_glossary`
2. If not found → insert (new entry)
3. If found:
   - `usage_count = max(existing.usage_count, incoming.usage_count)`
   - `aliases = list(set(existing.aliases + incoming.aliases))` (deduplicated union)
   - `last_used_at = max(existing.last_used_at, incoming.last_used_at)`
   - Update in place

---

## Authentication Pattern

All three endpoints use the existing `get_current_employee` dependency:

```python
@router.post("/api/expenses")
async def upload_expense(
    current_employee: Annotated[Employee, Depends(get_current_employee)],
    ...
):
```

---

## File Structure

```
backend/app/
├── routers/
│   ├── expenses.py       # POST /api/expenses
│   ├── corrections.py    # POST /api/corrections/batch
│   └── glossary.py       # POST /api/glossary/sync
├── schemas/
│   ├── expenses.py       # ExpenseUploadMetadata, ExpenseUploadResponse
│   ├── corrections.py    # CorrectionItem, BatchCorrectionsRequest, BatchCorrectionsResponse
│   └── glossary.py       # GlossaryEntrySync, GlossarySyncRequest, GlossarySyncResponse
└── services/
    ├── expense_service.py    # Upload + deduplication logic
    ├── correction_service.py # Batch ingest + glossary update trigger
    └── glossary_service.py   # Merge logic
```
