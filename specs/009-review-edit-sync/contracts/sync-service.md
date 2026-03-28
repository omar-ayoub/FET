# Contract: Frontend Sync Service

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27

---

## Overview

The frontend sync system consists of two hooks and one service module:

- `useHealthPoller()` — connectivity detection via /health polling
- `useSyncService()` — orchestrates the full sync cycle
- `syncService.ts` — pure sync logic (uploadExpense, batchCorrections, syncGlossary)

---

## `useHealthPoller`

```typescript
function useHealthPoller(): {
  isOnline: boolean;
  lastCheckedAt: Date | null;
  checkNow: () => Promise<void>;  // trigger immediate health check
}
```

### Behavior

1. **Polling**: `setInterval` at 30,000ms while `document.visibilityState === 'visible'`
2. **Focus resume**: `visibilitychange` event → immediate health check when visibility becomes `'visible'`
3. **Health check**: `GET /health` — online if HTTP 200 and `status !== 'unhealthy'`
4. **Reconnect trigger**: When `isOnline` transitions from `false → true`, emit a "connectivity restored" signal that `useSyncService` listens to
5. **No `navigator.onLine`**: Never used

---

## `useSyncService`

```typescript
function useSyncService(): {
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  triggerSync: () => Promise<void>;  // manual or auto-triggered
}
```

### Sync Cycle

```
triggerSync():
  if (isSyncing) return  // prevent concurrent cycles

  set isSyncing = true

  pendingExpenses = await db.expenses
    .where('status').equals('pending_sync')
    .and(e => !e.backoff_until || e.backoff_until <= new Date())
    .toArray()

  for expense of pendingExpenses (sequential):
    if (!expense.audio_blob):
      await db.expenses.update(expense.device_uuid, { status: 'error', failure_reason: 'missing_audio_blob' })
      continue

    try:
      result = await uploadExpense(expense)
      await db.expenses.update(expense.device_uuid, { status: 'synced', synced_at: new Date() })
    catch (e):
      if (e.status === 401):
        // Abort entire cycle
        await revertSyncingExpenses()
        triggerReAuth()
        break

      newRetryCount = expense.retry_count + 1
      if (newRetryCount >= 10):
        await db.expenses.update(expense.device_uuid, {
          status: 'permanently_failed',
          retry_count: newRetryCount,
          last_failed_at: new Date(),
          failure_reason: e.message
        })
      else:
        backoffSeconds = Math.min(30 * 2 ** (newRetryCount - 1), 300)
        await db.expenses.update(expense.device_uuid, {
          status: 'error',
          retry_count: newRetryCount,
          backoff_until: new Date(Date.now() + backoffSeconds * 1000),
          last_failed_at: new Date(),
          failure_reason: e.message
        })

  // Phase 2: Corrections
  await batchCorrections()

  // Phase 3: Glossary
  await syncGlossary()

  set isSyncing = false
  set lastSyncedAt = new Date()
```

### Trigger Points

| Event | Trigger |
|-------|---------|
| Health poll: `isOnline` transitions `false → true` | Auto |
| `visibilitychange` to visible | Auto (via `useHealthPoller`) |
| "Sync Now" button tap | Manual (`triggerSync()`) |

---

## `syncService.ts`

### `uploadExpense(expense: LocalExpense): Promise<ExpenseUploadResponse>`

```typescript
async function uploadExpense(expense: LocalExpense): Promise<ExpenseUploadResponse> {
  const form = new FormData();
  form.append('audio_blob', expense.audio_blob!, `audio.${getExtFromMime(expense.audio_mime_type)}`);
  if (expense.image_blob) {
    form.append('image_blob', expense.image_blob, 'image.jpg');
  }
  form.append('metadata', JSON.stringify({
    device_uuid: expense.device_uuid,
    employee_id: expense.employee_id,
    amount: expense.amount,
    currency: expense.currency,
    vendor: expense.vendor,
    category: expense.category,
    project: expense.project,
    notes: expense.notes,
    raw_transcription: expense.raw_transcription,
    created_at: expense.created_at.toISOString(),
  }));

  return apiClient<ExpenseUploadResponse>('/api/expenses', {
    method: 'POST',
    body: form,
    // NOTE: do NOT set Content-Type header — browser sets multipart boundary automatically
  });
}
```

### `batchCorrections(): Promise<void>`

1. `corrections = await db.corrections.where('is_synced').equals(0).toArray()`
2. If empty, skip
3. Map frontend naming to backend: `{ ai_value: c.original_value, human_value: c.corrected_value, ... }`
4. `POST /api/corrections/batch`
5. On success: `db.corrections.where('id').anyOf(ids).modify({ is_synced: 1 })`

### `syncGlossary(): Promise<void>`

1. `entries = await db.entityGlossary.toArray()`
2. If empty, skip
3. `POST /api/glossary/sync`
4. No local state change required (server merge is authoritative)

---

## i18n Keys Required

```
sync.status_online
sync.status_offline
sync.sync_now
sync.syncing
sync.last_synced_at
sync.last_synced_never
sync.pending_count
sync.permanently_failed_count
sync.error_auth_expired
sync.error_missing_blob
```

---

## Header Component Changes

The `Header` component must be updated to display:
1. Online/offline indicator (colored dot + text from `useHealthPoller`)
2. Pending sync badge (count from `usePendingSyncCount`)
3. "Sync Now" button (calls `triggerSync()` from `useSyncService`)
4. Last synced timestamp (from `useSyncService.lastSyncedAt`)
