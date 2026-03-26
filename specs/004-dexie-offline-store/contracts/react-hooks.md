# Contract: React Hooks

**Module**: 004-dexie-offline-store | **Version**: 1.0

## Overview

Thin React hooks wrapping `useLiveQuery` from `dexie-react-hooks`. All hooks return reactive data that auto-updates when underlying IndexedDB data changes.

## Hooks

### useExpenses

```typescript
function useExpenses(options?: {
  status?: ExpenseStatus;
  employeeId?: number;
}): {
  expenses: LocalExpense[];
  isLoading: boolean;
  create: (data: CreateExpenseInput, employeeId: number) => Promise<string>;
  update: (deviceUuid: string, data: UpdateExpenseInput) => Promise<void>;
  remove: (deviceUuid: string) => Promise<void>;
  transitionStatus: (deviceUuid: string, newStatus: ExpenseStatus) => Promise<void>;
}
```

- **Default behavior**: Returns all expenses sorted by `created_at` descending
- **Filtering**: Pass `status` and/or `employeeId` to filter
- **Reactivity**: List auto-updates on any expense table mutation

### useExpense

```typescript
function useExpense(deviceUuid: string): {
  expense: LocalExpense | undefined;
  isLoading: boolean;
}
```

- Returns a single expense by UUID, reactively updated

### usePendingSyncCount

```typescript
function usePendingSyncCount(): number
```

- Returns count of expenses with `status === 'pending_sync'`
- Default: `0` while loading
- Used by UI to display pending/synced counts (Constitution Principle I)

### useCorrections

```typescript
function useCorrections(expenseDeviceUuid: string): {
  corrections: LocalCorrection[];
  isLoading: boolean;
  create: (data: CreateCorrectionInput) => Promise<string>;
  markSynced: (id: string) => Promise<void>;
}
```

- Returns all corrections for a given expense, reactively updated

### useGlossary

```typescript
function useGlossary(fieldName: string): {
  entries: LocalGlossaryEntry[];
  isLoading: boolean;
  create: (data: CreateGlossaryInput) => Promise<string>;
  incrementUsage: (id: string) => Promise<void>;
}
```

- Returns glossary entries for a field, sorted by `usage_count` descending
- Reactively updates when entries are added or usage counts change

## Loading States

All hooks use `useLiveQuery`'s third parameter (default result) to provide immediate values:
- Array hooks default to `[]`
- Count hooks default to `0`
- Single-item hooks default to `undefined`

The `isLoading` flag is derived from the initial `undefined` state of `useLiveQuery` before the first query resolves.

## Dependencies

- `dexie-react-hooks` — provides `useLiveQuery`
- Repository modules (`src/db/expenses.ts`, etc.) — provides mutation methods
- Must be used within React components (hook rules apply)
