# Research: Dexie.js Offline Store

**Feature**: 004-dexie-offline-store | **Date**: 2026-03-26

## 1. Dexie.js v4 Database Setup with TypeScript

**Decision**: Use Dexie.js v4.x with `EntityTable<T, PKField>` type casting pattern.

**Rationale**: v4 introduces `EntityTable` — a built-in TypeScript helper that binds entity type and primary key field in one declaration. No separate `@types/dexie` package needed. The schema string only lists indexed fields; non-indexed fields (including Blobs) are stored automatically.

**Alternatives considered**:
- **Raw IndexedDB API**: Too verbose, no reactive queries, manual transaction management. Rejected.
- **idb (Jake Archibald's wrapper)**: Lighter but lacks reactive hooks, schema versioning DSL, and the ecosystem maturity of Dexie. Rejected.
- **localForage**: Key-value only, no table/index support. Unsuitable for relational-style queries. Rejected.
- **Dexie.js v3**: Still supported but lacks `EntityTable` typing and has known `bulkPut` liveQuery bugs fixed in v4. Rejected.

## 2. Reactive Queries via dexie-react-hooks

**Decision**: Use `useLiveQuery` from `dexie-react-hooks` for all component-facing data access.

**Rationale**: `useLiveQuery` uses Dexie's internal binary range tree algorithm to track which IndexedDB key ranges each query touches. When a write occurs (even from another tab), it efficiently determines if the query result may have changed and re-executes only affected queries. This provides automatic reactivity without manual subscriptions, event emitters, or React context re-renders.

**Alternatives considered**:
- **Manual useEffect + state**: Would require custom subscription/polling logic for every query. Error-prone and non-reactive. Rejected.
- **React Query + Dexie**: Adds unnecessary caching layer over an already-local database. React Query's cache invalidation model doesn't align with IndexedDB's transaction model. Rejected.
- **RxDB**: Full reactive database but heavyweight (CouchDB protocol, conflict resolution). Overkill for single-user local store. Rejected.

**Key usage pattern**:
```typescript
const expenses = useLiveQuery(
  () => db.expenses.where('status').equals('draft').toArray(),
  [],   // deps
  []    // default while loading
);
```

## 3. UUID v4 Generation Strategy

**Decision**: Use the `crypto.randomUUID()` Web API (native), with `uuid` npm package as fallback for older browsers.

**Rationale**: `crypto.randomUUID()` is available in all target browsers (Chrome 92+, Safari 15.4+, Firefox 95+) and generates cryptographically random UUID v4 strings without any dependency. Since our minimum browser support (Chrome 80+, Safari 14+) includes Safari 14 which lacks `crypto.randomUUID()`, we include the `uuid` package as a fallback.

**Alternatives considered**:
- **uuid package only**: Works everywhere but adds a dependency for something natively available in most targets. We use it as fallback only.
- **nanoid**: Shorter IDs but not UUID v4 format — won't match the PostgreSQL `device_uuid` column expectation. Rejected.
- **Custom implementation**: Fragile, not cryptographically sound on all platforms. Rejected.

**Implementation**:
```typescript
export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return uuidv4(); // fallback from 'uuid' package
}
```

## 4. Status State Machine

**Decision**: Implement a pure function status validator with an explicit transition map.

**Rationale**: The spec defines 5 valid transitions: `draft→pending_sync`, `pending_sync→synced`, `pending_sync→error`, `error→pending_sync`, and implicitly no backward transitions from `synced`. A transition map is the simplest, most testable approach — O(1) lookup, easily extended, and decoupled from the repository layer.

**Alternatives considered**:
- **XState / state machine library**: Full-featured but massive overkill for 4 states and 5 transitions. Adds a dependency for something implementable in ~15 lines. Rejected.
- **Enum + switch/case**: Works but less readable and harder to extend than a map. Rejected.
- **No validation (trust callers)**: Violates FR-007 and SC-005. Rejected.

**Transition map**:
```typescript
const VALID_TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  draft:        ['pending_sync'],
  pending_sync: ['synced', 'error'],
  synced:       [],           // terminal state — no transitions allowed
  error:        ['pending_sync'],  // retry path
};
```

## 5. Auto-Purge Strategy for Synced Expenses

**Decision**: Run purge logic on app startup and on a periodic interval (every 6 hours while app is open). Purge expenses where `status === 'synced'` and `synced_at` is older than 30 days (inclusive boundary).

**Rationale**: The spec requires auto-purge of synced expenses after 30 days (clarification: inclusive boundary). Running on startup ensures stale data is cleaned on every app open. The 6-hour interval handles long sessions. No service worker involvement needed — this is app-level logic.

**Alternatives considered**:
- **Service worker periodic sync**: Not supported on iOS (constitution Principle I notes iOS limitations). Rejected.
- **Purge on every write**: Adds unnecessary overhead to every expense operation. Rejected.
- **Manual purge only**: Violates FR-017 (auto-purge requirement). Rejected.

**Implementation approach**:
```typescript
export async function purgeOldSyncedExpenses(): Promise<number> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  return db.expenses
    .where('synced_at')
    .below(cutoff)
    .and(exp => exp.status === 'synced')
    .delete();
}
```

## 6. Blob Storage for Audio and Images

**Decision**: Store native `Blob` objects directly in Dexie.js fields. Do NOT base64-encode.

**Rationale**: IndexedDB natively supports Blob storage. Dexie preserves Blob objects through `put()`/`get()` round-trips. Native Blobs are ~33% smaller than base64 equivalents and can be directly used with `URL.createObjectURL()` for playback/display. The spec assumption explicitly states "Binary blob storage uses native Blob support rather than base64 encoding."

**Alternatives considered**:
- **Base64 string encoding**: 33% storage overhead, requires encode/decode, slower. Rejected per spec assumption.
- **External file storage (OPFS)**: More complex API, not needed for our blob sizes (10MB audio, 5MB image). Rejected.
- **Separate blob table with references**: Adds complexity without benefit — Dexie handles inline blobs well. Rejected.

**Key rule**: Blob fields must NOT be listed in the Dexie schema string (they cannot be indexed). They are stored as regular object properties.

## 7. Testing Strategy with fake-indexeddb

**Decision**: Use `fake-indexeddb` to provide an in-memory IndexedDB implementation for Vitest unit tests.

**Rationale**: `fake-indexeddb` is the standard approach for testing Dexie.js in Node.js environments. It provides a full IndexedDB implementation in memory, allowing tests to run without a browser. Dexie.js officially recommends it for testing.

**Alternatives considered**:
- **Browser-based tests only (Playwright)**: Slow for unit tests, overkill for testing pure data logic. Use for E2E only. Rejected for unit tests.
- **Mocking Dexie methods**: Brittle, doesn't test actual IndexedDB behavior. Rejected.
- **Dexie.js testing utilities**: None provided by the library — they recommend fake-indexeddb.

## 8. Storage Quota Error Handling

**Decision**: Catch `QuotaExceededError` from IndexedDB operations and surface structured console warnings per FR-018. Propagate the error to callers for UI handling.

**Rationale**: Browsers enforce per-origin storage quotas (typically 10-60% of disk space). When exceeded, IndexedDB throws `QuotaExceededError`. The spec requires structured logging (FR-018) and clear error surfacing (edge case). We log with `console.warn` using a structured format and re-throw for caller handling.

**Alternatives considered**:
- **Proactive quota checking via `navigator.storage.estimate()`**: Useful as supplementary info but doesn't prevent the error — quotas are estimates, not guarantees. Use as enhancement, not primary strategy.
- **Silent failure**: Violates FR-018 and edge case requirements. Rejected.
