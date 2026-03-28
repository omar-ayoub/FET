# Tasks: Review & Edit UX with Diff Engine + Sync Engine

**Input**: Design documents from `/specs/009-review-edit-sync/`
**Prerequisites**: plan.md ✅, spec.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Extend existing Dexie schema and TypeScript types; configure Docker upload volumes. These tasks must complete before any user story work begins.

- [X]  T001 Bump Dexie schema to version 2 in `src/db/database.ts` — add `backoff_until` to expenses index; keep corrections and entityGlossary unchanged
- [X]  T002 Extend `LocalExpense` interface in `src/db/types.ts` — add `retry_count: number`, `backoff_until: Date | null`, `last_failed_at: Date | null`, `failure_reason: string | null`, `ai_extraction: AIExtractionSnapshot | null`; add `AIExtractionSnapshot` interface; add `'permanently_failed'` to `ExpenseStatus` union
- [X]  T003 [P] Add uploads volume to `docker-compose.yml` — mount `uploads_data:/app/uploads`; add `uploads_data:` under top-level `volumes:`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Backend database migration and router registration. Must complete before US5 backend work begins. US1–US4 frontend work can proceed in parallel once Phase 1 is done.

**⚠️ CRITICAL**: Backend user story work (US5) cannot begin until this phase is complete.

- [X]  T004 Write Alembic migration in `backend/alembic/versions/` — `ALTER TYPE` to add new enum values (`draft`, `pending_sync`, `synced`, `error`, `permanently_failed`) to the expenses status column; `ALTER TABLE expenses ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0, last_failed_at TIMESTAMPTZ, failure_reason TEXT`
- [X]  T005 [P] Register new routers in `backend/app/main.py` — add placeholder imports for `expenses`, `corrections`, `glossary` routers (files may not exist yet; use try/except imports or add stubs); apply migration comment

**Checkpoint**: Foundation ready — US1–US4 frontend can proceed; US5 backend begins after Phase 2

---

## Phase 3: User Story 1 — Review AI-Extracted Expense and Confirm (Priority: P1) 🎯 MVP

**Goal**: A field agent opens the review form, sees AI-extracted values pre-filled alongside the raw transcription, edits if needed, and confirms. The expense is saved locally with `pending_sync` status. No network required.

**Independent Test**: Navigate to ReviewForm with a mock LocalExpense containing `ai_extraction` data. Edit one field. Tap "Confirm & Sync". Verify `db.expenses` has `status: 'pending_sync'` and `onConfirmed` was called. Verify confirm button is disabled when amount or vendor is empty.

### Tests for User Story 1

- [X]  T006 [P] [US1] Write Vitest unit test for ReviewForm confirm flow in `src/components/__tests__/ReviewForm.test.tsx` — test: form pre-fills from `ai_extraction`; confirm button disabled when amount or vendor empty; confirm updates expense status to `pending_sync`

### Implementation for User Story 1

- [X]  T007 [P] [US1] Add review i18n keys to `src/i18n/locales/en.json` — add all keys from `review.*` namespace: `review.title`, `review.raw_transcription_label`, `review.no_transcription`, `review.amount_label`, `review.amount_placeholder`, `review.vendor_label`, `review.vendor_placeholder`, `review.category_label`, `review.category_placeholder`, `review.category_other_label`, `review.category_other_placeholder`, `review.project_label`, `review.project_placeholder`, `review.notes_label`, `review.notes_placeholder`, `review.confirm_button`, `review.confirm_disabled_hint`, `review.cancel_button`, `review.category.food_beverage`, `review.category.transport`, `review.category.supplies`, `review.category.venue`, `review.category.equipment`, `review.category.printing`, `review.category.staff`, `review.category.other`
- [X]  T008 [P] [US1] Add review i18n keys to `src/i18n/locales/ar.json` — Arabic translations for all `review.*` keys added in T007
- [X]  T009 [US1] Create `src/components/ReviewForm.tsx` — controlled form component with props `{ expense: LocalExpense, onConfirmed: (uuid: string) => void, onCancel: () => void }`; pre-fill all fields from `expense.ai_extraction`; display `expense.raw_transcription` in read-only element (i18n key `review.no_transcription` when null); confirm button disabled when `amount.trim() === ''` or `vendor.trim() === ''` with `aria-disabled="true"`; category selector with 8 fixed options + free-text reveal when `other` selected; amount field enforces Western (Latin) numerals; all tap targets ≥44×44px; all labels/inputs linked via `htmlFor`/`id`; on confirm: update `db.expenses` with form values and `status: 'pending_sync'`, then call `onConfirmed(expense.device_uuid)` (diff engine wired in US2)
- [X]  T010 [US1] Update `src/pages/RecordPage.tsx` — after AI extraction result is available, navigate to ReviewForm route passing the expense `device_uuid`; add route rendering `<ReviewForm>` with Dexie lookup by uuid; on `onConfirmed` navigate to expenses list; on `onCancel` navigate back

**Checkpoint**: ReviewForm fully functional — form pre-fills, confirm saves locally as `pending_sync`. No corrections yet.

---

## Phase 4: User Story 2 — Diff Engine Captures Corrections (Priority: P2)

**Goal**: On confirm, the diff engine compares AI values vs user-submitted values field by field. Meaningful differences generate `LocalCorrection` records in Dexie and trigger entity glossary upserts.

**Independent Test**: Pre-fill ReviewForm with known AI values (`amount: 100, vendor: "Café Abc"`). Submit with `vendor: "Café ABC"` and `amount: 104` (4% change). Verify: one `LocalCorrection` record in `db.corrections` for `vendor`; zero for `amount`; `db.entityGlossary` has entry for `"Café ABC"` with `"Café Abc"` as alias.

### Tests for User Story 2

- [X]  T011 [P] [US2] Write Vitest unit tests for `diffEngine` in `src/utils/__tests__/diffEngine.test.ts` — test all field rules: vendor case difference creates correction; amount <5% change creates no correction; amount >5% change creates correction; null AI amount always creates correction; no changes = empty array; notes/project/category differences create corrections

### Implementation for User Story 2

- [X]  T012 [P] [US2] Create `src/utils/diffEngine.ts` — pure function `diffEngine(ai: AIExtractionSnapshot, user: ExpenseReviewFormState, expenseDeviceUuid: string): LocalCorrectionDraft[]`; implement all field comparison rules per contract: vendor (case-sensitive, trimmed), category (compute `other:<text>` when `other`), project, notes, amount (5% threshold, always create when `ai.amount === null`); return `LocalCorrectionDraft[]` with `is_synced: false` and `created_at: new Date()`
- [X]  T013 [P] [US2] Create `src/hooks/useDiffEngine.ts` — hook wrapper around `diffEngine` utility; returns `captureCorrections(ai, user, uuid): Promise<void>` that calls `diffEngine`, saves each draft via `db.corrections.add()`, and calls `upsertGlossaryEntry` for each correction on vendor/project fields
- [X]  T014 [US2] Add `upsertGlossaryEntry` function inline in `src/hooks/useDiffEngine.ts` or as helper in `src/utils/diffEngine.ts` — given `(fieldName, correctedValue, originalValue)`: query `db.entityGlossary` for matching `canonical_value + field_name`; if found: add `originalValue` to aliases (dedup), increment `usage_count`, update `last_used_at`; if not found: create new entry with `usage_count: 1`
- [X]  T015 [US2] Wire `useDiffEngine` into `src/components/ReviewForm.tsx` — in `onConfirm` handler, before updating expense status: call `captureCorrections(expense.ai_extraction, formValues, expense.device_uuid)`; proceed to `db.expenses.update(...)` after corrections are saved

**Checkpoint**: Diff engine operational — corrections and glossary updates captured silently on every confirm.

---

## Phase 5: User Story 3 — Autocomplete Vendor and Project from Local Glossary (Priority: P2)

**Goal**: Vendor and Project inputs show inline suggestions from the local entity glossary as the user types, ranked by usage_count, showing max 5 results. Works fully offline.

**Independent Test**: Seed `db.entityGlossary` with 10 vendor entries. Type partial text in vendor field. Verify ≤5 suggestions appear sorted by `usage_count DESC`. Disconnect network — verify suggestions still appear. Select a suggestion — verify input fills with `canonical_value` and `usage_count` is incremented in Dexie.

### Tests for User Story 3

- [X]  T016 [P] [US3] Write Vitest unit test for autocomplete query logic in `src/components/__tests__/ReviewForm.test.tsx` — extend existing test file: test that typing in vendor field triggers Dexie query; verify max 5 results; verify sorted by usage_count; verify selection fills field

### Implementation for User Story 3

- [X]  T017 [P] [US3] Add `autocomplete.no_results` i18n key to `src/i18n/locales/en.json` and `src/i18n/locales/ar.json`
- [X]  T018 [P] [US3] Create `src/components/AutocompleteSuggestions.tsx` — presentational component props: `{ suggestions: LocalGlossaryEntry[], onSelect: (entry: LocalGlossaryEntry) => void, fieldId: string }`; renders `role="listbox"` `<ul>` with `role="option"` items; renders `autocomplete.no_results` message when empty; all items ≥44px tap height; connected to input via `aria-controls`
- [X]  T019 [US3] Add autocomplete query logic to `src/components/ReviewForm.tsx` — add debounced (150ms) Dexie query on vendor and project input changes: `db.entityGlossary.where('field_name').equals(fieldName).filter(e => e.canonical_value.startsWith(inputValue)).sortBy('usage_count')` capped to 5; on suggestion select: fill input with `canonical_value`, increment `usage_count`, refresh `last_used_at` in Dexie; render `<AutocompleteSuggestions>` below each field

**Checkpoint**: Autocomplete operational offline from local glossary. US1–US3 complete — full review flow with corrections and suggestions works.

---

## Phase 6: User Story 4 — Connectivity Detection and Auto-Sync (Priority: P3)

**Goal**: The app polls `/health` every 30s (foreground only). When connectivity is restored, a sync cycle starts automatically. Header shows online/offline indicator, pending badge, Sync Now button, and last synced timestamp.

**Independent Test**: Mock `/health` to return 200 then fail then 200. Verify `isOnline` transitions trigger sync (mock `triggerSync`). Verify header indicator updates. Verify `visibilitychange` to `visible` triggers immediate health check.

### Tests for User Story 4

- [X]  T020 [P] [US4] Write Vitest unit tests for `useHealthPoller` in `src/hooks/__tests__/useHealthPoller.test.ts` — test: 30s interval polling; `visibilitychange` triggers immediate check; `isOnline: true` when response 200 and status !== 'unhealthy'; `false → true` transition emits reconnect signal; no `navigator.onLine` usage

### Implementation for User Story 4

- [X]  T021 [P] [US4] Add sync i18n keys to `src/i18n/locales/en.json` — add: `sync.status_online`, `sync.status_offline`, `sync.sync_now`, `sync.syncing`, `sync.last_synced_at`, `sync.last_synced_never`, `sync.pending_count`, `sync.permanently_failed_count`, `sync.error_auth_expired`, `sync.error_missing_blob`
- [X]  T022 [P] [US4] Add sync i18n keys to `src/i18n/locales/ar.json` — Arabic translations for all `sync.*` keys added in T021
- [X]  T023 [P] [US4] Create `src/hooks/useHealthPoller.ts` — returns `{ isOnline: boolean, lastCheckedAt: Date | null, checkNow: () => Promise<void> }`; `setInterval` at 30,000ms while `document.visibilityState === 'visible'`; `visibilitychange` listener triggers immediate check; `GET /health` — online if HTTP 200 and `status !== 'unhealthy'`; emits reconnect callback when `isOnline` transitions `false → true`; never uses `navigator.onLine`; clears interval and listener on unmount
- [X]  T024 [US4] Update `src/components/Header.tsx` (or equivalent header component) — add online/offline colored dot indicator using `useHealthPoller`; add pending sync badge showing count from Dexie live query `db.expenses.where('status').equals('pending_sync').count()`; add "Sync Now" button calling `triggerSync()` from `useSyncService` (stub for now — full impl in US5); add last synced timestamp display; all new text via i18n
- [X]  T025 [US4] Update `src/pages/ExpensesPage.tsx` — show sync status indicator per expense (pending_sync, synced, error, permanently_failed); display `permanently_failed` items visually distinct (different color/icon); show progress indicator while `isSyncing` is true

**Checkpoint**: Connectivity detection and header UI complete. Sync trigger wired but upload logic comes in US5.

---

## Phase 7: User Story 5 — Sync Uploads Expenses, Corrections, and Glossary (Priority: P3)

**Goal**: On sync trigger, the sync service uploads each `pending_sync` expense as multipart (audio + image + metadata), then batches corrections, then syncs glossary. Idempotent — duplicate uploads return 200 without creating duplicates. Exponential backoff up to 5 minutes; permanent failure after 10 retries.

**Independent Test**: Create a `pending_sync` expense with audio_blob. Trigger sync. Verify `POST /api/expenses` called with multipart body. Verify expense status becomes `synced`. Trigger sync again — verify no duplicate created (server returns `created: false`). Test 401 aborts cycle and reverts status to `pending_sync`.

### Tests for User Story 5

- [X]  T026 [P] [US5] Write pytest unit tests in `backend/tests/unit/test_expense_service.py` — test deduplication by `device_uuid`; test new expense insert returns `created: true`; test existing expense returns `created: false`; test file save path generation
- [X]  T027 [P] [US5] Write pytest unit tests in `backend/tests/unit/test_correction_service.py` — test batch insert skips duplicates on `(expense_device_uuid, field_name, ai_value)`; test `synced_count` and `skipped_count` in response
- [X]  T028 [P] [US5] Write pytest unit tests in `backend/tests/unit/test_glossary_service.py` — test merge: higher `usage_count` wins; test aliases union (deduplication); test `last_used_at` takes max; test new entry created when not found
- [X]  T029 [P] [US5] Write pytest integration tests in `backend/tests/integration/test_expenses_upload.py` — test multipart upload creates expense row; test duplicate `device_uuid` returns 200 with `created: false`; test missing `audio_blob` returns 422; test 401 on invalid JWT
- [X]  T030 [P] [US5] Write pytest integration tests in `backend/tests/integration/test_corrections_batch.py` — test batch insert with valid JWT; test duplicate skip; test empty batch returns 200
- [X]  T031 [P] [US5] Write pytest integration tests in `backend/tests/integration/test_glossary_sync.py` — test merge strategy; test new entry creation; test empty entries list returns 200
- [X]  T032 [P] [US5] Write Vitest unit tests for `useSyncService` in `src/hooks/__tests__/useSyncService.test.ts` — test: sequential processing (not parallel); missing audio_blob marks expense as `error`; 401 aborts cycle and reverts; retry_count increments; exponential backoff formula `min(30 * 2^(n-1), 300)`; 10th retry marks `permanently_failed`

### Backend Implementation for User Story 5

- [X]  T033 [P] [US5] Create Pydantic schemas in `backend/app/schemas/expenses.py` — `ExpenseUploadMetadata(BaseModel)` with `ConfigDict(str_strip_whitespace=True)` and all fields per contract; `ExpenseUploadResponse(BaseModel)` with `id`, `device_uuid`, `status`, `created: bool`
- [X]  T034 [P] [US5] Create Pydantic schemas in `backend/app/schemas/corrections.py` — `CorrectionItem(BaseModel)`, `BatchCorrectionsRequest(BaseModel)`, `BatchCorrectionsResponse(BaseModel)` with `synced_count` and `skipped_count`
- [X]  T035 [P] [US5] Create Pydantic schemas in `backend/app/schemas/glossary.py` — `GlossaryEntrySync(BaseModel)` with `usage_count: int = Field(ge=0)`, `GlossarySyncRequest(BaseModel)`, `GlossarySyncResponse(BaseModel)` with `merged_count` and `created_count`
- [X]  T036 [US5] Implement `backend/app/services/expense_service.py` — async `upload_expense(db, employee_id, metadata, audio_file, image_file)`: query by `device_uuid`; if exists return `(existing_row, False)`; save audio to `/app/uploads/audio/{device_uuid}.{ext}`, image to `/app/uploads/images/{device_uuid}.jpg`; insert row; return `(new_row, True)`
- [X]  T037 [US5] Implement `backend/app/services/correction_service.py` — async `batch_ingest(db, corrections: list[CorrectionItem])`: for each item check `(expense_device_uuid, field_name, ai_value)` uniqueness; skip duplicates; insert new; return `{ synced_count, skipped_count }`
- [X]  T038 [US5] Implement `backend/app/services/glossary_service.py` — async `sync_entries(db, entries: list[GlossaryEntrySync])`: for each entry lookup `(field_name, canonical_value)`; if missing insert (increment `created_count`); if found apply merge strategy: `usage_count = max(...)`, `aliases = list(set(existing + incoming))`, `last_used_at = max(...)`; return `{ merged_count, created_count }`
- [X]  T039 [US5] Implement `backend/app/routers/expenses.py` — `POST /api/expenses` with `Depends(get_current_employee)`, `UploadFile` for audio and optional image, `Form(...)` for metadata JSON string; parse metadata with `ExpenseUploadMetadata.model_validate_json()`; call `expense_service.upload_expense()`; return `ExpenseUploadResponse`; apply slowapi rate limit 10 req/min
- [X]  T040 [US5] Implement `backend/app/routers/corrections.py` — `POST /api/corrections/batch` with `Depends(get_current_employee)`, `BatchCorrectionsRequest` JSON body; call `correction_service.batch_ingest()`; return `BatchCorrectionsResponse`
- [X]  T041 [US5] Implement `backend/app/routers/glossary.py` — `POST /api/glossary/sync` with `Depends(get_current_employee)`, `GlossarySyncRequest` JSON body; call `glossary_service.sync_entries()`; return `GlossarySyncResponse`
- [X]  T042 [US5] Update `backend/app/main.py` — replace stub imports with real router includes: `app.include_router(expenses.router)`, `app.include_router(corrections.router)`, `app.include_router(glossary.router)`

### Frontend Implementation for User Story 5

- [X]  T043 [P] [US5] Create `src/services/syncService.ts` — implement three functions: `uploadExpense(expense)` builds `FormData` with `audio_blob`, optional `image_blob`, and `metadata` JSON string, calls `apiClient<ExpenseUploadResponse>('/api/expenses', { method: 'POST', body: form })` without Content-Type header; `batchCorrections()` queries `db.corrections.where('is_synced').equals(0)`, maps field names (`original_value → ai_value`, `corrected_value → human_value`), posts to `/api/corrections/batch`, marks synced; `syncGlossary()` fetches all `db.entityGlossary` entries, posts to `/api/glossary/sync`
- [X]  T044 [US5] Create `src/hooks/useSyncService.ts` — returns `{ isSyncing, lastSyncedAt, triggerSync }`; `triggerSync()` guards against concurrent calls; queries `db.expenses.where('status').equals('pending_sync').and(e => !e.backoff_until || e.backoff_until <= new Date())`; processes sequentially; on 401: revert in-progress to `pending_sync`, call re-auth prompt, break; on other error: increment `retry_count`, apply backoff `min(30 * 2^(n-1), 300)s`; on 10th failure: mark `permanently_failed`; after expenses: call `batchCorrections()` then `syncGlossary()`; set `isSyncing = false` and `lastSyncedAt`
- [X]  T045 [US5] Wire `useSyncService` reconnect trigger in `src/hooks/useHealthPoller.ts` — accept optional `onReconnect: () => void` callback; call it when `isOnline` transitions `false → true`
- [X]  T046 [US5] Connect `useSyncService` to header Sync Now button and reconnect callback — ensure `triggerSync` from `useSyncService` is passed to `Header` and `useHealthPoller`

**Checkpoint**: Full sync cycle operational — expenses upload, corrections batch, glossary sync, idempotent retries, and exponential backoff all working.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final integration, edge cases, and validation pass

- [X]  T047 [P] Verify `'permanently_failed'` status is handled in all Dexie queries throughout the app — grep for `status` filter usages; ensure no query accidentally includes `permanently_failed` in sync candidates
- [X]  T048 [P] Validate all i18n keys in `en.json` and `ar.json` have matching entries — run `diff` on key sets; add any missing Arabic translations
- [X]  T049 Run quickstart.md verification checklist — manually verify all 13 checklist items from `specs/009-review-edit-sync/quickstart.md`; fix any failures
- [X]  T050 Confirm Dexie version 2 upgrade path — test in browser: open app with version 1 data, verify auto-migration preserves existing expenses with `retry_count: 0` defaults

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS US5 backend only
- **US1 (Phase 3)**: Depends on Phase 1 only — can start as soon as Dexie types are ready
- **US2 (Phase 4)**: Depends on US1 (ReviewForm must exist to wire diff engine)
- **US3 (Phase 5)**: Depends on US1 (adds to ReviewForm); independent of US2
- **US4 (Phase 6)**: Depends on Phase 1 only — independent of US1–US3
- **US5 (Phase 7)**: Depends on Phase 2 (backend DB), US1 (expense status flow), US4 (sync trigger)
- **Polish (Phase 8)**: Depends on all phases complete

### User Story Dependencies

```
Phase 1 (Setup)
├── US1 (P1) → US2 (P2) [diff wired into ReviewForm]
│              US3 (P2) [autocomplete wired into ReviewForm] — parallel with US2
├── US4 (P3) → US5 (P3) [sync trigger + upload]
└── Phase 2 → US5 backend (parallel with US1–US4)
```

### Within Each User Story

- Models/schemas → services → routers (backend)
- Utilities → hooks → components (frontend)
- Tests marked [P] run in parallel before/alongside implementation
- Wire into parent component last (ReviewForm, Header, useSyncService)

### Parallel Opportunities

- T007 + T008 (i18n files) run in parallel
- T021 + T022 (sync i18n) run in parallel
- T026–T032 (all test writing) run in parallel
- T033 + T034 + T035 (backend schemas) run in parallel
- T036 + T037 + T038 (backend services) run in parallel after schemas
- T039 + T040 + T041 (backend routers) run in parallel after their respective services
- US2 and US3 can be worked in parallel (both add to ReviewForm via different hooks)

---

## Parallel Example: User Story 5 Backend

```bash
# Launch all schema tasks together (T033, T034, T035):
Task: "Create Pydantic schemas in backend/app/schemas/expenses.py"
Task: "Create Pydantic schemas in backend/app/schemas/corrections.py"
Task: "Create Pydantic schemas in backend/app/schemas/glossary.py"

# Then launch all service tasks together (T036, T037, T038):
Task: "Implement backend/app/services/expense_service.py"
Task: "Implement backend/app/services/correction_service.py"
Task: "Implement backend/app/services/glossary_service.py"

# Then launch all router tasks together (T039, T040, T041):
Task: "Implement backend/app/routers/expenses.py"
Task: "Implement backend/app/routers/corrections.py"
Task: "Implement backend/app/routers/glossary.py"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T003)
2. Complete Phase 3: User Story 1 (T006–T010)
3. **STOP and VALIDATE**: ReviewForm opens, pre-fills, saves as `pending_sync` to Dexie
4. Demo the human-in-the-loop gate working locally

### Incremental Delivery

1. Phase 1 → Phase 3 (US1): Review form works → Demo
2. Add Phase 4 (US2): Corrections captured → Demo
3. Add Phase 5 (US3): Autocomplete active → Demo
4. Add Phase 2 + Phase 6 (US4 + DB migration): Connectivity detection + header UI → Demo
5. Add Phase 7 (US5): Full sync to backend → Demo
6. Phase 8: Polish → Ship

### Parallel Team Strategy

With two developers after Phase 1:
- **Developer A**: US1 → US2 → US3 (frontend review flow)
- **Developer B**: Phase 2 → US4 → US5 backend schemas/services/routers

Frontend US5 (syncService + useSyncService) joins after both tracks complete.

---

## Notes

- [P] tasks = different files, no shared state dependencies
- [Story] label maps each task to a specific user story for traceability
- Amount field Western numeral enforcement: use `inputMode="decimal"` + pattern validation; strip non-Latin digits on input
- `is_synced` in Dexie is stored as `0`/`1` (not boolean) for Dexie index compatibility — use `.equals(0)` in queries
- Do NOT set `Content-Type: multipart/form-data` manually — let the browser set the boundary automatically
- Confirm after each phase checkpoint before moving to the next phase
