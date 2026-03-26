# Quickstart: Dexie.js Offline Store

**Module**: 004-dexie-offline-store

## Prerequisites

- Module 1 (Frontend PWA Shell) completed — React/Vite/TypeScript app running
- Module 3 (PIN Authentication) completed — AuthContext provides `employee.id`
- Node.js 20+, npm

## Install Dependencies

```bash
npm install dexie dexie-react-hooks uuid
npm install -D @types/uuid fake-indexeddb
```

## Verify Installation

```bash
# Run the offline store unit tests
npm test -- --run src/db/
```

## Key Files

| File | Purpose |
|------|---------|
| `src/db/database.ts` | Dexie instance + table definitions |
| `src/db/types.ts` | TypeScript interfaces |
| `src/db/expenses.ts` | Expense CRUD + status transitions |
| `src/db/corrections.ts` | Correction CRUD |
| `src/db/glossary.ts` | Glossary CRUD |
| `src/db/status-machine.ts` | Status transition validator |
| `src/db/purge.ts` | 30-day auto-purge for synced expenses |
| `src/hooks/useExpenses.ts` | Reactive expense hook |
| `src/hooks/usePendingSyncCount.ts` | Pending count hook |
| `src/hooks/useCorrections.ts` | Reactive corrections hook |
| `src/hooks/useGlossary.ts` | Reactive glossary hook |

## Usage Example

```typescript
// In a React component:
import { useExpenses } from '../hooks/useExpenses';
import { usePendingSyncCount } from '../hooks/usePendingSyncCount';

function ExpenseList() {
  const { expenses, create, transitionStatus } = useExpenses({ status: 'draft' });
  const pendingCount = usePendingSyncCount();

  const handleCreate = async () => {
    // employee_id comes from AuthContext
    await create({ amount: 150, currency: 'EGP', vendor: 'Carrefour' }, employee.id);
  };

  return (
    <div>
      <p>Pending sync: {pendingCount}</p>
      {expenses.map(exp => (
        <div key={exp.device_uuid}>{exp.vendor} — {exp.amount}</div>
      ))}
    </div>
  );
}
```

## Auto-Purge Setup

The auto-purge runs automatically on app startup. Initialize it in your app root:

```typescript
// In App.tsx or main.tsx
import { useEffect } from 'react';
import { startAutoPurge } from './db/purge';

function App() {
  useEffect(() => {
    const stopPurge = startAutoPurge();
    return stopPurge; // cleanup on unmount
  }, []);
  // ...
}
```

## Testing

```bash
# All offline store tests
npm test -- --run src/db/

# Specific test file
npm test -- --run src/db/__tests__/expenses.test.ts

# Watch mode during development
npm test -- src/db/
```

Tests use `fake-indexeddb` for in-memory IndexedDB — no browser required.

## Browser DevTools

To inspect the local database:
1. Open Chrome DevTools → Application → IndexedDB
2. Look for database `PillarsVoiceOps`
3. Browse tables: `expenses`, `corrections`, `entityGlossary`
