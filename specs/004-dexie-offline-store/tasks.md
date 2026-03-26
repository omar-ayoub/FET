# Tasks: Dexie.js Offline Store

**Input**: Design documents from `/specs/004-dexie-offline-store/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are included — the spec references Vitest unit tests and the project already uses Vitest.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Frontend**: `src/` at repository root (existing React app shell)
- **New directories**: `src/db/` (database layer), new hooks in `src/hooks/`
- **Tests**: `src/db/__tests__/` for unit tests

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install dependencies and create project structure for the offline store module

- [X] T001 Install Dexie.js dependencies: `npm install dexie dexie-react-hooks uuid` and `npm install -D @types/uuid fake-indexeddb`
- [X] T002 Create directory structure: `src/db/`, `src/db/__tests__/`
- [X] T003 [P] Configure Vitest to use fake-indexeddb globally in `vitest.config.ts` or `src/db/__tests__/setup.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, database instance, UUID generation, and status machine that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 [P] Define TypeScript interfaces and types (ExpenseStatus, LocalExpense, LocalCorrection, LocalGlossaryEntry, ExtractedExpense, CreateExpenseInput, UpdateExpenseInput, CreateCorrectionInput, CreateGlossaryInput, UpdateGlossaryInput) in `src/db/types.ts`
- [X] T005 [P] Implement UUID generation utility (`generateUUID`) using `crypto.randomUUID()` with `uuid` v4 fallback in `src/db/uuid.ts`
- [X] T006 [P] Implement status state machine with transition map, `isValidTransition()`, and `assertValidTransition()` in `src/db/status-machine.ts`
- [X] T007 Create Dexie database singleton (`PillarsVoiceOps`), version 1 declaration with 3 table schemas (expenses, corrections, entityGlossary), and typed `EntityTable` exports in `src/db/database.ts`
- [X] T008 Create barrel re-export file in `src/db/index.ts`
- [X] T009 [P] Write unit tests for status machine (all valid transitions pass, all invalid transitions throw, self-transitions rejected) in `src/db/__tests__/status-machine.test.ts`
- [X] T010 [P] Write unit tests for UUID generation (returns valid UUID v4 format, generates unique values) in `src/db/__tests__/uuid.test.ts`

**Checkpoint**: Foundation ready — types, database instance, UUID generation, and status machine are in place

---

## Phase 3: User Story 1 — Create and Store Expense Locally (Priority: P1) 🎯 MVP

**Goal**: Field workers can create expenses that persist in IndexedDB with device-generated UUIDs, draft status, and timestamps. Expenses survive page reloads and can be updated.

**Independent Test**: Create an expense via the repository, reload the page (or re-query), verify all fields are intact including Blob attachments.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T011 [P] [US1] Write unit tests for expense creation (generates UUID, sets status=draft, sets created_at/updated_at, associates employee_id) in `src/db/__tests__/expenses.test.ts`
- [X] T012 [P] [US1] Write unit tests for expense retrieval by UUID and expense update (fields persist, updated_at changes) in `src/db/__tests__/expenses.test.ts`
- [X] T013 [P] [US1] Write unit tests for expense deletion (hard-delete, not found after delete) in `src/db/__tests__/expenses.test.ts`
- [X] T014 [P] [US1] Write unit tests for duplicate UUID rejection and quota error handling in `src/db/__tests__/expenses.test.ts`

### Implementation for User Story 1

- [X] T015 [US1] Implement expense repository: `createExpense()`, `getExpense()`, `updateExpense()`, `deleteExpense()`, `getAllExpenses()` in `src/db/expenses.ts`
- [X] T016 [US1] Add structured console warnings for quota errors and operation failures (FR-018) in `src/db/expenses.ts`
- [X] T017 [US1] Implement `useExpenses` hook (basic: all expenses, create, update, remove) and `useExpense` single-item hook in `src/hooks/useExpenses.ts`

**Checkpoint**: Expenses can be created, read, updated, and deleted locally. MVP is functional.

---

## Phase 4: User Story 2 — Track Expense Sync Status (Priority: P1)

**Goal**: Each expense transitions through status states (draft → pending_sync → synced/error) with enforced validation. Invalid transitions are rejected.

**Independent Test**: Create an expense in draft, transition through all valid paths, verify invalid transitions throw errors.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T018 [P] [US2] Write unit tests for `transitionStatus()`: draft→pending_sync, pending_sync→synced (sets synced_at), pending_sync→error, error→pending_sync (retry) in `src/db/__tests__/expenses-status.test.ts`
- [X] T019 [P] [US2] Write unit tests for invalid transitions: synced→draft rejected, draft→synced rejected, draft→error rejected in `src/db/__tests__/expenses-status.test.ts`

### Implementation for User Story 2

- [X] T020 [US2] Implement `transitionStatus()` in expense repository: validate via status machine, set synced_at on sync, log invalid transitions as structured warnings in `src/db/expenses.ts`
- [X] T021 [US2] Add `transitionStatus` method to `useExpenses` hook in `src/hooks/useExpenses.ts`

**Checkpoint**: Status transitions are fully enforced. Expenses track sync lifecycle.

---

## Phase 5: User Story 3 — View and Filter Expenses from Local Store (Priority: P2)

**Goal**: Expenses can be filtered by status and employee_id. Reactive hooks auto-update when data changes. Pending sync count is always available.

**Independent Test**: Create multiple expenses with different statuses/employees, verify filtering returns correct subsets, verify reactive updates without manual refresh.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T022 [P] [US3] Write unit tests for `getExpensesByStatus()`, `getExpensesByEmployee()`, and `getPendingSyncCount()` in `src/db/__tests__/expenses-queries.test.ts`

### Implementation for User Story 3

- [X] T023 [US3] Implement `getExpensesByStatus()`, `getExpensesByEmployee()`, `getPendingSyncCount()` in `src/db/expenses.ts`
- [X] T024 [US3] Add filtering options (status, employeeId) to `useExpenses` hook in `src/hooks/useExpenses.ts`
- [X] T025 [P] [US3] Implement `usePendingSyncCount` hook in `src/hooks/usePendingSyncCount.ts`

**Checkpoint**: Filtering and reactive queries work. Pending count available for UI.

---

## Phase 6: User Story 4 — Store and Retrieve Corrections (Priority: P2)

**Goal**: User corrections to AI-extracted fields are stored locally, linked to parent expenses, and trackable by sync status.

**Independent Test**: Create a correction for an expense, query corrections by expense UUID, mark as synced, verify persistence.

### Tests for User Story 4 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T026 [P] [US4] Write unit tests for correction CRUD: create (generates UUID, sets is_synced=0), get by expense UUID, mark synced, get unsynced in `src/db/__tests__/corrections.test.ts`

### Implementation for User Story 4

- [X] T027 [US4] Implement correction repository: `createCorrection()`, `getCorrectionsByExpense()`, `markCorrectionSynced()`, `getUnsyncedCorrections()` in `src/db/corrections.ts`
- [X] T028 [US4] Implement `useCorrections` hook with reactive queries and mutation methods in `src/hooks/useCorrections.ts`
- [X] T029 [US4] Update barrel exports in `src/db/index.ts` to include corrections repository

**Checkpoint**: Corrections can be created, queried, and tracked for sync.

---

## Phase 7: User Story 5 — Manage Entity Glossary (Priority: P3)

**Goal**: Local glossary of entity values (vendor names, categories) with usage frequency tracking and alias support.

**Independent Test**: Create glossary entries, increment usage counts, query by field name and verify sorted by usage count descending.

### Tests for User Story 5 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T030 [P] [US5] Write unit tests for glossary CRUD: create (usage_count=0), get by field name (sorted by usage desc), increment usage, update entry in `src/db/__tests__/glossary.test.ts`

### Implementation for User Story 5

- [X] T031 [US5] Implement glossary repository: `createEntry()`, `getEntriesByField()`, `incrementUsageCount()`, `updateEntry()` in `src/db/glossary.ts`
- [X] T032 [US5] Implement `useGlossary` hook with reactive queries and mutation methods in `src/hooks/useGlossary.ts`
- [X] T033 [US5] Update barrel exports in `src/db/index.ts` to include glossary repository

**Checkpoint**: Glossary entries can be managed with frequency tracking.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Auto-purge, integration across stories, final validation

- [X] T034 Implement auto-purge service: `purgeOldSyncedExpenses()` and `startAutoPurge()` (purge synced expenses > 30 days, inclusive boundary, runs on startup + every 6 hours) in `src/db/purge.ts`
- [X] T035 [P] Write unit tests for auto-purge (purges at exactly 30 days, keeps < 30 days, only purges synced status, returns count) in `src/db/__tests__/purge.test.ts`
- [X] T036 [P] Wire auto-purge startup into app root (`useEffect` in `src/App.tsx` or `src/main.tsx`)
- [X] T037 Final barrel export review: ensure all repositories, hooks, and types are exported from `src/db/index.ts`
- [X] T038 Run full test suite and verify all tests pass
- [X] T039 Run quickstart.md validation: verify install steps, usage examples, and DevTools inspection work

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3–7)**: All depend on Foundational phase completion
  - US1 and US2 are both P1 but US2 depends on US1 (needs expenses to transition)
  - US3 depends on US1 (needs expenses to filter)
  - US4 can start after Foundational (only needs corrections table)
  - US5 can start after Foundational (only needs glossary table)
- **Polish (Phase 8)**: Depends on US1 + US2 for purge (needs synced expenses)

### User Story Dependencies

- **US1 (P1)**: After Foundational → no other story dependencies
- **US2 (P1)**: After US1 → needs expense repository for `transitionStatus`
- **US3 (P2)**: After US1 → needs expense repository for query methods
- **US4 (P2)**: After Foundational → independent of expenses (separate table)
- **US5 (P3)**: After Foundational → independent of expenses (separate table)

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Repository methods before hooks
- Core implementation before integration

### Parallel Opportunities

- T004, T005, T006 can all run in parallel (types, UUID, status machine)
- T009, T010 can run in parallel (independent test files)
- T011–T014 can all run in parallel (same test file, different test blocks)
- US4 and US5 can run in parallel with US2/US3 (independent tables)
- T034, T035, T036 — purge impl and tests can parallel with wiring

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Write unit tests for expense creation in src/db/__tests__/expenses.test.ts"
Task: "Write unit tests for expense retrieval/update in src/db/__tests__/expenses.test.ts"
Task: "Write unit tests for expense deletion in src/db/__tests__/expenses.test.ts"
Task: "Write unit tests for duplicate UUID and quota errors in src/db/__tests__/expenses.test.ts"
```

## Parallel Example: Independent Stories (US4 + US5)

```bash
# These can run in parallel since they touch different tables and files:
Task: "Implement correction repository in src/db/corrections.ts"
Task: "Implement glossary repository in src/db/glossary.ts"

Task: "Implement useCorrections hook in src/hooks/useCorrections.ts"
Task: "Implement useGlossary hook in src/hooks/useGlossary.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (install deps, create dirs)
2. Complete Phase 2: Foundational (types, DB, UUID, status machine)
3. Complete Phase 3: User Story 1 (expense CRUD)
4. **STOP and VALIDATE**: Create expenses, verify persistence, test Blob storage
5. This alone delivers the core offline data backbone

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 → Expense CRUD works → MVP!
3. Add US2 → Status tracking works → Sync readiness
4. Add US3 → Filtering + reactive queries → UX ready
5. Add US4 → Corrections tracked → AI learning loop data layer ready
6. Add US5 → Glossary managed → Autocomplete data layer ready
7. Polish → Auto-purge, final validation → Module complete

### Parallel Team Strategy

With multiple developers after Foundational is complete:
- Developer A: US1 → US2 → US3 (expense pipeline, sequential)
- Developer B: US4 + US5 (independent tables, parallel)
- Both: Polish phase together

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
