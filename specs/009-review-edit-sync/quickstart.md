# Quickstart: Review & Edit UX with Diff Engine + Sync Engine

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27

---

## Prerequisites

Ensure Modules 1–8 are complete and the Docker stack is running:

```bash
docker compose up -d
docker compose logs -f api  # verify no startup errors
```

The backend must be running at `http://localhost:8000`. The frontend dev server at `http://localhost:5173`.

---

## What This Module Adds

| Layer | New Files | Purpose |
|-------|-----------|---------|
| Frontend components | `ReviewForm.tsx`, `AutocompleteSuggestions.tsx` | Review form + autocomplete |
| Frontend hooks | `useHealthPoller.ts`, `useSyncService.ts`, `useDiffEngine.ts` | Connectivity + sync + diff |
| Frontend services | `syncService.ts` | Expense/corrections/glossary upload |
| Frontend pages | Updates to `RecordPage.tsx`, `ExpensesPage.tsx` | Review flow integration |
| Frontend i18n | Updates to `en.json`, `ar.json` | Review + sync strings |
| Backend routers | `expenses.py`, `corrections.py`, `glossary.py` | Three new endpoints |
| Backend schemas | `expenses.py`, `corrections.py`, `glossary.py` | Pydantic V2 request/response models |
| Backend services | `expense_service.py`, `correction_service.py`, `glossary_service.py` | Business logic |
| DB migration | Alembic migration | Status enum extension + new columns |

---

## Backend Setup

### 1. Run the Alembic Migration

```bash
docker compose exec api alembic revision --autogenerate -m "add sync fields to expenses"
docker compose exec api alembic upgrade head
```

Verify the migration added:
- New enum values to `expenses.status`: `draft`, `pending_sync`, `synced`, `error`, `permanently_failed`
- New columns: `expenses.retry_count`, `expenses.last_failed_at`, `expenses.failure_reason`

### 2. Create Upload Directories

```bash
docker compose exec api mkdir -p /app/uploads/audio /app/uploads/images
```

> In production, these are Docker volume mounts. See `docker-compose.yml` for volume configuration.

### 3. Register New Routers

In `backend/app/main.py`, add:
```python
from app.routers import expenses, corrections, glossary
app.include_router(expenses.router)
app.include_router(corrections.router)
app.include_router(glossary.router)
```

---

## Frontend Setup

### 1. Dexie Version Bump

The `expenses` table needs new indexed fields. In `src/db/database.ts`, bump to version 2:

```typescript
db.version(2).stores({
  expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
  corrections: '++id, expense_device_uuid, field_name, is_synced',
  entityGlossary: '++id, field_name, canonical_value, usage_count',
});
```

Existing data is preserved; Dexie performs schema upgrades automatically.

### 2. Add Retry Fields to TypeScript Types

In `src/db/types.ts`, add to `LocalExpense`:
```typescript
retry_count: number;
backoff_until: Date | null;
last_failed_at: Date | null;
failure_reason: string | null;
```

Also add `AIExtractionSnapshot` interface and ensure `'permanently_failed'` is in `ExpenseStatus`.

---

## Testing the Review Flow

### Manual Test: Review Form

1. Complete a voice recording in RecordPage
2. AI extraction should pre-fill the form
3. Edit the Vendor field
4. Tap "Confirm & Sync" — verify expense shows `pending_sync` in Dexie DevTools

### Manual Test: Sync

1. With at least one `pending_sync` expense, open the app while online
2. Within 30 seconds, the health poller triggers a sync cycle
3. Verify the expense status changes to `synced`
4. Check the backend: `docker compose exec api python -c "from app.models import Expense; ..."`

### Manual Test: Offline Confirm

1. Disconnect from network (or use browser DevTools → Network → Offline)
2. Complete a review form and confirm
3. Expense saves as `pending_sync` — no error shown
4. Reconnect network — sync should begin within 30 seconds

---

## Running Tests

### Backend Tests

```bash
# Unit tests (no DB required)
docker compose exec api pytest tests/unit/ -v

# Integration tests (requires running PostgreSQL)
docker compose exec api pytest tests/integration/ -v

# New tests to add:
# tests/unit/test_expense_service.py
# tests/unit/test_correction_service.py
# tests/unit/test_glossary_service.py
# tests/integration/test_expenses_upload.py
# tests/integration/test_corrections_batch.py
# tests/integration/test_glossary_sync.py
```

### Frontend Tests

```bash
# Unit tests
npm run test

# New test files:
# src/hooks/__tests__/useHealthPoller.test.ts
# src/hooks/__tests__/useSyncService.test.ts
# src/utils/__tests__/diffEngine.test.ts
# src/components/__tests__/ReviewForm.test.tsx
```

---

## Key Environment Variables

No new environment variables required for this module. The existing backend configuration (database URL, secret key, OpenAI API key) is sufficient.

For production, configure the uploads directory as a persistent Docker volume:

```yaml
# docker-compose.yml addition
volumes:
  - uploads_data:/app/uploads

volumes:
  uploads_data:
```

---

## Verification Checklist

- [ ] `POST /api/expenses` returns 200 for new upload
- [ ] `POST /api/expenses` returns 200 (not 409) for duplicate `device_uuid`
- [ ] `POST /api/corrections/batch` saves corrections and skips duplicates
- [ ] `POST /api/glossary/sync` merges entries with higher `usage_count` wins
- [ ] Review form "Confirm & Sync" button disabled when amount or vendor empty
- [ ] Diff engine creates `LocalCorrection` only for meaningful changes (5% threshold on amount)
- [ ] Glossary autocomplete shows ≤5 results, sorted by `usage_count DESC`
- [ ] Autocomplete works in airplane mode (no network calls)
- [ ] Health poller uses `/health` endpoint — no `navigator.onLine`
- [ ] 401 during sync aborts cycle and prompts re-auth
- [ ] After 10 retries, expense marked `permanently_failed`
- [ ] All UI strings present in both `en.json` and `ar.json`
- [ ] Amount input shows only Western (Latin) numerals
