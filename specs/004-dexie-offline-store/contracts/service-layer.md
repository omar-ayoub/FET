# Contract: Data Access Service Layer

**Module**: 004-dexie-offline-store | **Version**: 1.0

## Overview

Three repository modules provide CRUD operations for each table. All methods return Promises. Status transitions are validated by the status machine before execution.

## Expense Repository (`src/db/expenses.ts`)

### Methods

| Method | Signature | Description |
|--------|-----------|-------------|
| `createExpense` | `(data: CreateExpenseInput, employeeId: number) => Promise<string>` | Creates expense with generated UUID, status="draft", auto-set employee_id. Returns device_uuid. |
| `getExpense` | `(deviceUuid: string) => Promise<LocalExpense \| undefined>` | Get single expense by UUID. |
| `updateExpense` | `(deviceUuid: string, data: UpdateExpenseInput) => Promise<void>` | Update mutable fields. Sets updated_at. Cannot change status (use transitionStatus). |
| `deleteExpense` | `(deviceUuid: string) => Promise<void>` | Hard-delete expense from local store. |
| `transitionStatus` | `(deviceUuid: string, newStatus: ExpenseStatus) => Promise<void>` | Validates transition via state machine, then updates status. Sets synced_at when transitioning to "synced". |
| `getExpensesByStatus` | `(status: ExpenseStatus) => Promise<LocalExpense[]>` | Filter by status. |
| `getExpensesByEmployee` | `(employeeId: number) => Promise<LocalExpense[]>` | Filter by employee. |
| `getPendingSyncCount` | `() => Promise<number>` | Count expenses with status="pending_sync". |
| `getAllExpenses` | `() => Promise<LocalExpense[]>` | All expenses, ordered by created_at descending. |

### Input Types

```typescript
interface CreateExpenseInput {
  amount?: number | null;
  currency?: string | null;
  vendor?: string | null;
  category?: string | null;
  description?: string | null;
  expense_date?: string | null;
  audio_blob?: Blob | null;
  audio_mime_type?: string | null;
  image_blob?: Blob | null;
  extracted_data?: ExtractedExpense | null;
}

interface UpdateExpenseInput {
  amount?: number | null;
  currency?: string | null;
  vendor?: string | null;
  category?: string | null;
  description?: string | null;
  expense_date?: string | null;
  audio_blob?: Blob | null;
  audio_mime_type?: string | null;
  image_blob?: Blob | null;
  extracted_data?: ExtractedExpense | null;
}
```

### Error Conditions

| Error | When |
|-------|------|
| `InvalidStatusTransition` | `transitionStatus` called with an invalid from→to pair |
| `ExpenseNotFound` | UUID doesn't match any local expense |
| `QuotaExceeded` | Browser storage quota exceeded during write |

## Correction Repository (`src/db/corrections.ts`)

### Methods

| Method | Signature | Description |
|--------|-----------|-------------|
| `createCorrection` | `(data: CreateCorrectionInput) => Promise<string>` | Creates correction with generated UUID. Returns id. |
| `getCorrectionsByExpense` | `(expenseUuid: string) => Promise<LocalCorrection[]>` | All corrections for an expense. |
| `markCorrectionSynced` | `(id: string) => Promise<void>` | Set is_synced = 1. |
| `getUnsyncedCorrections` | `() => Promise<LocalCorrection[]>` | All corrections where is_synced = 0. |

### Input Types

```typescript
interface CreateCorrectionInput {
  expense_device_uuid: string;
  field_name: string;
  original_value: string;
  corrected_value: string;
}
```

## Glossary Repository (`src/db/glossary.ts`)

### Methods

| Method | Signature | Description |
|--------|-----------|-------------|
| `createEntry` | `(data: CreateGlossaryInput) => Promise<string>` | Creates entry with generated UUID, usage_count=0. Returns id. |
| `getEntriesByField` | `(fieldName: string) => Promise<LocalGlossaryEntry[]>` | Entries for a field, sorted by usage_count desc. |
| `incrementUsageCount` | `(id: string) => Promise<void>` | Increment usage_count by 1. |
| `updateEntry` | `(id: string, data: UpdateGlossaryInput) => Promise<void>` | Update canonical_value or aliases. |

### Input Types

```typescript
interface CreateGlossaryInput {
  field_name: string;
  canonical_value: string;
  aliases?: string[];
}

interface UpdateGlossaryInput {
  canonical_value?: string;
  aliases?: string[];
}
```

## Purge Service (`src/db/purge.ts`)

| Method | Signature | Description |
|--------|-----------|-------------|
| `purgeOldSyncedExpenses` | `() => Promise<number>` | Delete synced expenses older than 30 days. Returns count deleted. |
| `startAutoPurge` | `() => () => void` | Runs purge on call and every 6 hours. Returns cleanup function. |

## Status Machine (`src/db/status-machine.ts`)

| Method | Signature | Description |
|--------|-----------|-------------|
| `isValidTransition` | `(from: ExpenseStatus, to: ExpenseStatus) => boolean` | Returns true if transition is allowed. |
| `assertValidTransition` | `(from: ExpenseStatus, to: ExpenseStatus) => void` | Throws `InvalidStatusTransition` if not allowed. |
