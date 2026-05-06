# Error Fixes — Pillars Voice Ops

Instructions for GLM to fix all confirmed bugs and inconsistencies found during code review.
Fix each issue in order. Do not skip any step.

---

## Fix 1 — Dead `revertSyncingExpenses` function (High)

**File**: `src/hooks/useSyncService.ts`
**Lines**: 95–103

**Problem**: The function checks `expense.status === 'syncing'` but `'syncing'` is not a valid
`ExpenseStatus`. The type is `'draft' | 'pending_sync' | 'synced' | 'error' | 'permanently_failed'`.
The condition is always false so no expense is ever reverted when a 401 aborts the sync.
Additionally, the function is passed `pendingExpenses` (the snapshot from before the sync loop
started), so by the time a 401 fires some entries in that list may already be `'synced'`. Reverting
the entire list would corrupt those records.

**Fix**:
1. Remove the `if (expense.status === 'syncing')` guard — the function should only be called for
   expenses that were still pending, so revert unconditionally.
2. Track which expenses were actually attempted (started the inner try block) in a separate array,
   and pass only those to `revertSyncingExpenses` — not the full `pendingExpenses` list.

Replace the function body at lines 95–103 with:

```ts
async function revertSyncingExpenses(expenses: LocalExpense[]): Promise<void> {
  for (const expense of expenses) {
    await db.expenses.update(expense.device_uuid, {
      status: 'pending_sync' as ExpenseStatus,
    });
  }
}
```

Inside `triggerSync`, introduce an `attempted` array and populate it in the loop:

```ts
const attempted: LocalExpense[] = [];

for (const expense of pendingExpenses) {
  if (!expense.audio_blob) {
    // ... existing skip logic ...
    continue;
  }

  attempted.push(expense);   // <-- add this line before the inner try

  try {
    // ... existing sync logic ...
  } catch (error: any) {
    if (error.status === 401) {
      logger.error('sync', 'Auth expired — aborting sync');
      await revertSyncingExpenses(attempted);   // <-- pass attempted, not pendingExpenses
      break;
    }
    // ... rest of error handling ...
  }
}
```

---

## Fix 2 — File writes before DB commit — orphaned files on failure (High)

**File**: `backend/app/services/expense_service.py`
**Lines**: 34–66 (upload_expense function)

**Problem**: Audio and image files are written to disk before `db.add()` and `await db.commit()`.
If the database commit fails for any reason (constraint violation, connection drop, etc.), the files
are left on disk permanently with no corresponding database record. On retry the idempotency check
finds no existing record, writes the files again (overwriting), and may fail again.

**Fix**: Wrap the entire function body in a try/except so that if anything after the file writes
fails, the written files are deleted before re-raising. Restructure the function like this:

```python
async def upload_expense(
    db: AsyncSession,
    employee_id: int,
    metadata: ExpenseUploadMetadata,
    audio_file: UploadFile,
    image_file: UploadFile | None,
) -> tuple[Expense, bool]:
    result = await db.execute(
        select(Expense).where(Expense.device_uuid == metadata.device_uuid)
    )
    existing = result.scalar_one_or_none()
    if existing:
        return existing, False

    Path('/app/uploads/audio').mkdir(parents=True, exist_ok=True)
    Path('/app/uploads/images').mkdir(parents=True, exist_ok=True)

    audio_ext = Path(audio_file.filename).suffix
    audio_path = f"/app/uploads/audio/{metadata.device_uuid}{audio_ext}"
    image_path = None

    written_files: list[str] = []

    try:
        audio_content = await audio_file.read()
        with open(audio_path, "wb") as f:
            f.write(audio_content)
        written_files.append(audio_path)

        if image_file:
            image_path = f"/app/uploads/images/{metadata.device_uuid}.jpg"
            image_content = await image_file.read()
            with open(image_path, "wb") as f:
                f.write(image_content)
            written_files.append(image_path)

        expense = Expense(
            device_uuid=metadata.device_uuid,
            employee_id=employee_id,
            amount=metadata.amount or 0,
            currency=metadata.currency,
            vendor=metadata.vendor,
            category=metadata.category,
            project=metadata.project,
            notes=metadata.notes,
            audio_path=audio_path,
            image_path=image_path,
            raw_transcription=metadata.raw_transcription,
            status=ExpenseStatus.pending,
        )
        db.add(expense)
        await db.commit()
        await db.refresh(expense)
        return expense, True

    except Exception:
        for path in written_files:
            try:
                Path(path).unlink(missing_ok=True)
            except OSError:
                pass
        raise
```

Apply the same try/except cleanup pattern to the `update_expense` function for the file-replacement
paths (lines 106–122).

---

## Fix 3 — `captureCorrections` failure silently drops corrections (High)

**File**: `src/components/ReviewForm.tsx`
**Line**: ~258 (inside the form submit handler)

**Problem**: `captureCorrections` iterates over correction drafts and calls `db.corrections.add()`
for each. If IndexedDB throws (quota exceeded, schema mismatch, etc.), the error propagates up and
is not caught separately. The expense still gets updated and sent to `pending_sync`, but the
correction data is permanently lost — no retry is possible.

**Find** the section in the submit handler that calls `captureCorrections` and update it:

```ts
// BEFORE
await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);

// AFTER
try {
  await captureCorrections(expense.ai_extraction, formValues, expense.device_uuid);
} catch (err) {
  logger.error('review', 'Failed to save corrections — continuing without them', { error: String(err) });
}
```

This ensures corrections failures are logged and visible in diagnostics without blocking the
expense from being submitted. The decision to continue (rather than abort) is intentional: losing
a correction is less harmful than losing the expense record itself.

---

## Fix 4 — Naive `datetime.now()` — timezone inconsistency (Low)

**File**: `backend/app/services/auth.py`
**Line**: 98

**Problem**: Line 98 uses `datetime.now()` (naive, local timezone) while every other datetime in
this file uses `datetime.now(timezone.utc)`. If this value were ever used in arithmetic with a
timezone-aware datetime it would raise `TypeError: can't compare offset-naive and offset-aware`.

**Find** line 98 and change:
```python
# BEFORE
window_start=(datetime.now() - timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)).isoformat(),

# AFTER
window_start=(datetime.now(timezone.utc) - timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)).isoformat(),
```

---

## Fix 5 — Lazy logger initialization — non-idiomatic global mutation (Low)

**File**: `backend/app/services/auth.py`
**Lines**: 11–19 and all `log = get_logger()` call sites

**Problem**: `logger = None` at module level with a lazy `get_logger()` singleton is used nowhere
else in the backend. All other services initialize `logger = structlog.get_logger(__name__)` at
module level. The lazy pattern here uses a deferred `import structlog` inside the function for no
reason — structlog is already imported in every other service file at the top level.

**Replace** the entire lazy logger block (lines 11–19) and all its call sites:

```python
# DELETE lines 11-19:
#   logger = None
#   def get_logger():
#       global logger
#       if logger is None:
#           import structlog
#           logger = structlog.get_logger(__name__)
#       return logger

# ADD at the top of the file, after the existing imports:
import structlog
logger = structlog.get_logger(__name__)
```

Then find every occurrence of:
```python
log = get_logger()
log.info(...)
log.warning(...)
log.debug(...)
log.error(...)
```

And replace with direct calls:
```python
logger.info(...)
logger.warning(...)
logger.debug(...)
logger.error(...)
```

There are 5 call sites: lines 36, 46, 76, 94, and inside `check_rate_limit`. Remove every
`log = get_logger()` line and replace the `log.` calls with `logger.`.

---

## Fix 6 — Add React Error Boundary (Low)

**File**: `src/App.tsx` (and a new file `src/components/ErrorBoundary.tsx`)

**Problem**: No error boundary exists in the React tree. An uncaught render error in any component
produces a blank white screen. For an offline-first app this is critical — the user may have
unsaved data in IndexedDB and no way to recover without a hard refresh.

**Step 1** — Create `src/components/ErrorBoundary.tsx`:

```tsx
import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-lg font-semibold text-content-primary">
            Something went wrong.
          </p>
          <button
            className="rounded-lg bg-accent px-6 py-3 text-white"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
```

Note: The button text ("Something went wrong." / "Reload") must be translated via `t()` if i18n
is available inside class components. If that is complex, use a simple fallback string here only —
this screen is seen rarely and must always render even when i18n itself fails.

**Step 2** — Wrap the router in `src/App.tsx`:

```tsx
import { ErrorBoundary } from './components/ErrorBoundary';

// Wrap the outermost return:
return (
  <ErrorBoundary>
    {/* existing router/provider tree */}
  </ErrorBoundary>
);
```

---

## Verification Checklist

After applying all fixes, verify:

- [ ] `ExpenseStatus` type in `src/db/types.ts` does not contain `'syncing'`
- [ ] `revertSyncingExpenses` no longer checks `expense.status === 'syncing'`
- [ ] `triggerSync` passes only `attempted` (not `pendingExpenses`) to `revertSyncingExpenses`
- [ ] `upload_expense` in `expense_service.py` deletes written files if `db.commit()` throws
- [ ] `captureCorrections` failure in `ReviewForm.tsx` is caught and logged, not rethrown
- [ ] `auth.py` has no `logger = None` / `get_logger()` pattern remaining
- [ ] `datetime.now(timezone.utc)` used consistently throughout `auth.py`
- [ ] `ErrorBoundary` wraps the root of `App.tsx`
- [ ] `npx tsc --noEmit` passes with zero errors
- [ ] `docker compose exec api pytest` passes with zero failures
