# Feature Specification: Dexie.js Offline Store

**Feature Branch**: `004-dexie-offline-store`
**Created**: 2026-03-26
**Status**: Draft
**Input**: User description: "Dexie.js Offline Store — Implement the complete client-side IndexedDB database using Dexie.js v4.x with dexie-react-hooks. Module 5 of 11 for Pillars Voice Ops."

## Clarifications

### Session 2026-03-26

- Q: Can an expense in "error" status be retried? → A: Yes, error → pending_sync is a valid transition (retry path).
- Q: Should expense deletion be soft-delete or hard-delete? → A: Hard delete — local store only; backend holds authoritative copy post-sync.
- Q: Where does employee_id on expenses originate? → A: From authenticated session (Module 3 PIN auth) — auto-associated on creation.
- Q: Should synced expenses be retained locally indefinitely or auto-purged? → A: Retain for 30 days after sync, then auto-purge to manage storage.
- Q: Should the store log errors for debugging? → A: Yes, structured console warnings for quota errors, invalid transitions, and operation failures.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create and Store Expense Locally (Priority: P1)

A field worker opens the app while offline (or online) and creates a new expense entry. The expense is saved locally to the device's IndexedDB with a unique device-generated identifier. The worker can close the app and reopen it later to find the expense still present.

**Why this priority**: This is the core purpose of the offline store — without local expense persistence, no downstream feature (voice capture, camera, sync) can function.

**Independent Test**: Can be fully tested by creating an expense record via the data access layer and verifying it persists across page reloads. Delivers immediate value as the offline data backbone.

**Acceptance Scenarios**:

1. **Given** the app is open (online or offline), **When** a new expense is created through the data access layer, **Then** it is saved locally with a unique device UUID, status "draft", and a creation timestamp.
2. **Given** an expense was previously saved, **When** the app is reopened, **Then** the expense is retrievable by its device UUID with all fields intact.
3. **Given** an expense exists in draft status, **When** its fields are updated, **Then** the changes are persisted locally and the updated_at timestamp reflects the change.

---

### User Story 2 - Track Expense Sync Status (Priority: P1)

A field worker submits expenses for syncing. Each expense transitions through clear status states (draft, pending_sync, synced, error) so the worker always knows which expenses have been uploaded and which are still local-only.

**Why this priority**: Status tracking is essential for data integrity — without it, expenses could be lost or duplicated during sync.

**Independent Test**: Can be tested by transitioning an expense through each status and verifying the transitions follow allowed paths (draft → pending_sync → synced/error).

**Acceptance Scenarios**:

1. **Given** a new expense is created, **When** it is saved, **Then** its status defaults to "draft".
2. **Given** an expense has status "draft", **When** it is marked for sync, **Then** its status changes to "pending_sync".
3. **Given** an expense has status "pending_sync", **When** sync succeeds, **Then** its status changes to "synced".
4. **Given** an expense has status "pending_sync", **When** sync fails, **Then** its status changes to "error".
5. **Given** an expense has status "error", **When** a retry is requested, **Then** its status changes back to "pending_sync".
6. **Given** an expense has status "synced", **When** any attempt is made to change its status backward to "draft", **Then** the transition is rejected.

---

### User Story 3 - View and Filter Expenses from Local Store (Priority: P2)

A field worker views their list of locally stored expenses. They can filter by status (e.g., show only drafts or errors) or by employee. The list updates in real time as new expenses are added or statuses change — no manual refresh needed.

**Why this priority**: Real-time reactive queries provide immediate UX feedback and are needed by the expense list UI.

**Independent Test**: Can be tested by adding/modifying expenses and verifying the reactive query hooks return updated results without manual re-fetching.

**Acceptance Scenarios**:

1. **Given** multiple expenses exist locally, **When** the expense list is queried with no filter, **Then** all expenses are returned.
2. **Given** multiple expenses with different statuses exist, **When** filtering by status "draft", **Then** only draft expenses are returned.
3. **Given** the expense list is displayed, **When** a new expense is added, **Then** the list updates reactively without manual refresh.
4. **Given** expenses exist, **When** the pending sync count is queried, **Then** it returns the correct count of expenses with status "pending_sync".

---

### User Story 4 - Store and Retrieve Corrections (Priority: P2)

When an AI-extracted expense field is corrected by the user, the correction is logged locally. These corrections are tracked per expense and per field, enabling future AI model improvement and local correction history.

**Why this priority**: Corrections feed the AI learning loop and are needed before the sync module can upload them.

**Independent Test**: Can be tested by creating corrections for an expense and retrieving them by expense UUID.

**Acceptance Scenarios**:

1. **Given** an expense exists, **When** a correction is created for a specific field, **Then** it is stored with the expense reference, field name, old value, new value, and a "not synced" flag.
2. **Given** corrections exist for an expense, **When** corrections are queried by expense UUID, **Then** all corrections for that expense are returned.
3. **Given** a correction is synced to the server, **When** its synced flag is updated, **Then** the change persists locally.

---

### User Story 5 - Manage Entity Glossary (Priority: P3)

The system maintains a local glossary of known entity values (vendor names, categories, etc.) to assist with auto-completion and AI accuracy. Each glossary entry tracks usage frequency and known aliases.

**Why this priority**: The glossary improves AI extraction accuracy over time but is not required for core expense capture.

**Independent Test**: Can be tested by adding glossary entries and querying them by field name, verifying usage counts increment correctly.

**Acceptance Scenarios**:

1. **Given** no glossary entries exist for a field, **When** a new entry is created with a canonical value and aliases, **Then** it is stored with usage_count initialized to zero.
2. **Given** a glossary entry exists, **When** its usage count is incremented, **Then** the updated count persists.
3. **Given** multiple glossary entries exist, **When** querying by field name, **Then** entries for that field are returned sorted by usage count descending.

---

### Edge Cases

- What happens when an expense with a duplicate device UUID is inserted? The system must reject the duplicate and surface an error.
- What happens when the device storage quota is exceeded? The system must surface a clear error to the user rather than silently failing.
- What happens when a status transition is invalid (e.g., synced → draft)? The system must reject the transition and throw an error.
- What happens when blob data (audio/image) is very large? The system must handle blobs up to the browser's IndexedDB storage limit without corrupting other records.
- What happens when the database schema needs to upgrade (app version update)? The system must migrate existing data to the new schema without data loss.
- What happens when an expense in "error" status is retried? The system must transition it back to "pending_sync" for re-attempt.
- What happens when auto-purge runs and an expense is exactly 30 days old? The system must purge it (inclusive boundary).
- What happens when no authenticated session exists at expense creation time? The system must reject the operation and surface an error.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide three local data tables: expenses, corrections, and entity glossary.
- **FR-002**: Each expense MUST be identified by a locally-generated UUID v4 string as its primary key.
- **FR-003**: Expenses MUST be indexed by status, employee identifier, and creation timestamp for efficient querying.
- **FR-004**: Corrections MUST be indexed by parent expense UUID, field name, and sync status.
- **FR-005**: Entity glossary entries MUST be indexed by field name, canonical value, and usage count.
- **FR-006**: System MUST support storing binary data (audio and image blobs) within expense records.
- **FR-007**: System MUST enforce valid status transitions: draft → pending_sync → synced, draft → pending_sync → error, and error → pending_sync (retry). No backward transitions from synced. No direct draft → synced.
- **FR-008**: System MUST provide reactive query hooks that automatically update when underlying data changes.
- **FR-009**: System MUST provide a data access service layer with create, read, update, and delete operations for each table.
- **FR-010**: System MUST generate UUID v4 identifiers locally without requiring a network connection.
- **FR-011**: System MUST support filtering expenses by status and employee identifier.
- **FR-012**: System MUST provide a count of expenses pending synchronization.
- **FR-013**: System MUST handle database schema upgrades without data loss when the app version changes.
- **FR-014**: System MUST store structured AI extraction output alongside expense records.
- **FR-015**: System MUST automatically associate the authenticated employee's identifier (from PIN auth session) with each new expense on creation.
- **FR-016**: System MUST hard-delete expenses from the local store when deletion is requested — no soft-delete mechanism required for local data.
- **FR-017**: System MUST auto-purge synced expenses that are older than 30 days since their sync timestamp to manage local storage.
- **FR-018**: System MUST log storage quota errors, invalid status transitions, and operation failures as structured console warnings for field debugging.

### Key Entities

- **LocalExpense**: A field expense record captured on-device. Contains identification (device UUID), financial data (amount, currency, vendor, category, description), media attachments (audio blob, image blob, audio MIME type), AI extraction output, sync status, employee association (auto-set from authenticated PIN session), synced_at timestamp (for auto-purge scheduling), and timestamps.
- **LocalCorrection**: A record of a user's correction to an AI-extracted field value. Links to a parent expense, identifies the corrected field, stores old and new values, and tracks whether it has been synced to the server.
- **LocalGlossaryEntry**: A known entity value for a specific field (e.g., vendor names, categories). Stores a canonical value, a list of known aliases, and a usage frequency count to improve future AI suggestions.
- **ExtractedExpense**: The structured output from AI voice/image processing. Contains parsed financial fields (amount, currency, vendor, category, date, description) that populate a LocalExpense.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All expense CRUD operations complete in under 100 milliseconds on a mid-range mobile device.
- **SC-002**: Reactive query hooks reflect data changes within 1 second of the underlying data mutation — no manual refresh required.
- **SC-003**: The offline store functions identically whether the device is online or offline — 100% of operations succeed without network connectivity.
- **SC-004**: Database schema upgrades preserve 100% of existing user data with zero data loss.
- **SC-005**: The system correctly rejects 100% of invalid status transitions and provides a clear error indication.
- **SC-006**: Expenses with binary attachments (audio up to 10MB, images up to 5MB) are stored and retrieved without corruption.
- **SC-007**: The pending sync count accurately reflects the number of expenses awaiting upload at all times.

## Assumptions

- The app runs in modern browsers that support IndexedDB (Chrome 80+, Safari 14+, Firefox 78+).
- Storage quota is managed by the browser; the system will surface errors when quota is exceeded but will not implement custom quota management.
- UUID v4 collision probability is accepted as negligibly low and no server-side deduplication is needed at this layer.
- Audio MIME types supported include at minimum audio/webm and audio/mp4 (device-dependent).
- The glossary is local-only in this module; server-side glossary sync is a future module concern.
- Binary blob storage uses native Blob support rather than base64 encoding, to optimize storage efficiency.

## Dependencies

- **Module 1 (Frontend PWA Shell)**: Provides the React/Vite/TypeScript application shell that this module extends.
- **No backend dependency**: This module is entirely client-side. Backend sync integration is a future module.

## Scope Boundaries

### In Scope
- IndexedDB database setup and table definitions
- TypeScript interfaces for all data entities
- UUID v4 generation utility
- Reactive React hooks for querying data
- Data access service layer (CRUD)
- Status state machine with transition validation
- Database schema versioning and migration

### Out of Scope
- Server synchronization logic (future module)
- Voice recording or camera capture (future modules — they will write to this store)
- UI components for displaying or editing expenses
- Conflict resolution for multi-device scenarios
- Data encryption at rest
- Backup/export functionality
