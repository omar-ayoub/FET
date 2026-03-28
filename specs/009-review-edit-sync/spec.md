# Feature Specification: Review & Edit UX with Diff Engine + Sync Engine

**Feature Branch**: `009-review-edit-sync`
**Created**: 2026-03-27
**Status**: Draft
**Input**: User description: "Review & Edit UX with Diff Engine + Sync Engine — Implement the human-in-the-loop review form, correction feedback capture, and foreground sync system."

## Clarifications

### Session 2026-03-27

- Q: What should happen when AI extraction returns null for a required field (amount or vendor)? → A: Open the form with the field empty; the confirm button stays disabled until the user fills it manually. No blocking error screen.
- Q: What is the maximum number of times a failed sync item should be retried before being permanently failed? → A: 10 retries max, then mark as `permanently_failed`.
- Q: What happens when the auth token expires mid-sync cycle? → A: Abort the sync cycle immediately, revert in-progress items to `pending_sync`, prompt the user to re-authenticate.
- Q: How many autocomplete suggestions should be shown at most? → A: 5 suggestions maximum.
- Q: What happens when audio or image blob is missing at sync time? → A: Block the upload and mark the expense as `error`; no metadata-only partial upload.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review AI-Extracted Expense and Confirm (Priority: P1)

A field agent has just finished recording a voice memo. The app shows the raw transcription text alongside a pre-filled form containing AI-extracted values (amount, vendor, category, project, notes). The agent reviews the form, corrects any errors, and taps "Confirm & Sync" to finalize the expense.

**Why this priority**: This is the core human-in-the-loop workflow. Without it, AI output has no review gate and incorrect expenses would be stored unchecked.

**Independent Test**: Navigate to the review form with mock AI output. Edit one field. Tap confirm. Verify a LocalCorrection record appears in local storage for the edited field, and the expense status changes to pending_sync.

**Acceptance Scenarios**:

1. **Given** an AI extraction result exists, **When** the review form opens, **Then** all fields are pre-filled with AI values and raw transcription text is displayed above the form.
2. **Given** the form is open, **When** the amount or vendor field is empty, **Then** the "Confirm & Sync" button is disabled.
3. **Given** both amount and vendor are filled, **When** the agent taps "Confirm & Sync", **Then** the expense is saved locally with status `pending_sync`.

---

### User Story 2 - Diff Engine Captures Corrections (Priority: P2)

After reviewing the AI-extracted form, the agent changes the vendor name from an incorrect value to the correct one and also adjusts the amount slightly (less than 5%). On confirm, the app detects only the vendor change as meaningful and records a LocalCorrection — updating the entity glossary with the corrected vendor name.

**Why this priority**: Correction capture is the feedback loop that improves future AI accuracy. It must work silently and reliably without user friction.

**Independent Test**: Pre-fill a form with known AI values, modify vendor and amount by <5%, confirm. Verify only vendor generates a LocalCorrection and the entity glossary entry is created/updated.

**Acceptance Scenarios**:

1. **Given** AI output has vendor "Café Abc" and user enters "Café ABC", **When** confirmed, **Then** a LocalCorrection for the vendor field is saved and entity glossary is updated with the alias.
2. **Given** AI output has amount 100 and user enters 104 (4% change), **When** confirmed, **Then** no LocalCorrection is created for the amount field.
3. **Given** AI output has amount 100 and user enters 110 (10% change), **When** confirmed, **Then** a LocalCorrection for the amount field is saved.
4. **Given** no fields were changed, **When** confirmed, **Then** no LocalCorrection records are created.

---

### User Story 3 - Autocomplete Vendor and Project from Local Glossary (Priority: P2)

While typing in the Vendor field, the agent sees suggestions pulled from the local entity glossary, ranked by how frequently each entry has been used. This works even when the device is offline.

**Why this priority**: Autocomplete reduces typos and improves consistency, especially for recurring vendors. Offline support is critical for field usage.

**Independent Test**: Seed entity glossary with entries. Type partial text in vendor field. Verify suggestions appear ranked by usage_count, all without network connectivity.

**Acceptance Scenarios**:

1. **Given** the entity glossary has entries, **When** the user types in the Vendor or Project field, **Then** matching suggestions appear ranked by usage_count descending.
2. **Given** the device is offline, **When** the user types in either autocomplete field, **Then** suggestions still appear from local glossary.
3. **Given** no entries match the typed text, **When** suggestions are queried, **Then** an empty list is shown with no error.

---

### User Story 4 - Connectivity Detection and Auto-Sync (Priority: P3)

The app continuously monitors connectivity by polling the health endpoint. When connectivity is detected, it automatically uploads all `pending_sync` expenses. A status indicator in the header shows online/offline state in both Arabic and English. The agent can also trigger a manual sync via "Sync Now".

**Why this priority**: Foreground auto-sync removes the burden of manual uploads for connected agents, while the status indicator provides confidence in data delivery.

**Independent Test**: Create a pending expense offline. Restore network access. Within 30 seconds the expense status changes to `synced` and the header shows the online indicator.

**Acceptance Scenarios**:

1. **Given** the app is in the foreground, **When** 30 seconds pass, **Then** GET /health is polled and connection status is updated in the header.
2. **Given** connectivity is restored while the app is in the foreground, **When** the health poll succeeds, **Then** a sync cycle begins automatically.
3. **Given** the app regains focus after being backgrounded, **When** the visibilitychange event fires, **Then** a health check and sync cycle are triggered immediately.
4. **Given** the agent taps "Sync Now", **When** the button is tapped, **Then** a sync cycle begins immediately regardless of the poll timer state.

---

### User Story 5 - Sync Uploads Expenses, Corrections, and Glossary (Priority: P3)

On sync, the app uploads pending expenses as multipart requests (with audio and image blobs), then sends corrections and glossary updates to their respective endpoints. If the same expense is re-uploaded (e.g., after a crash), the server returns the existing record without creating a duplicate.

**Why this priority**: Data must reach the backend reliably and without duplication. Idempotency prevents data corruption on retries.

**Independent Test**: Create an expense and sync. Trigger sync again. Verify the server returns the same record (no duplicate). Verify corrections and glossary updates appear in backend after sync.

**Acceptance Scenarios**:

1. **Given** an expense with `pending_sync` status exists, **When** sync runs, **Then** the expense is uploaded as multipart and status changes to `synced`.
2. **Given** the same expense is uploaded a second time, **When** the server processes the request, **Then** the server returns 200 with the existing record and no duplicate is created.
3. **Given** a sync cycle starts with a network failure mid-upload, **When** the failure occurs, **Then** the expense status is set to `error` and retried on the next sync cycle.
4. **Given** a sync failure has occurred multiple times, **When** retry attempts accumulate, **Then** exponential backoff is applied up to a 5-minute maximum interval.

---

### Edge Cases

- **Null AI required fields**: If AI extraction returns null for amount or vendor, the review form opens with those fields empty. The "Confirm & Sync" button remains disabled until the user manually fills them (covered by FR-004). No blocking error screen is shown.
- **Missing blobs at sync time**: If an expense is missing its audio or image blob when the sync service attempts upload, the expense is marked `error` and the upload is blocked. It will not be uploaded as metadata-only. The agent must re-record or re-capture before sync can proceed.
- **Auth token expiry mid-sync**: If the server returns 401 during a sync cycle, the sync cycle is aborted immediately. All in-progress items revert to `pending_sync`. The app prompts the agent to re-authenticate before sync resumes.
- **Max retry limit reached**: After 10 failed retry attempts, an expense (or correction) is marked `permanently_failed` and removed from the active retry queue. The pending badge still counts it but distinguishes it visually. Manual intervention required.
- **Large glossary performance**: Autocomplete queries are bounded to the top 5 suggestions by usage_count. This cap ensures sub-200ms response time regardless of total glossary size.
- **Intermittent connectivity mid-batch**: If connectivity drops mid-sync cycle, any expense currently uploading is marked `error`. Already-synced expenses in the same cycle retain their `synced` status. The next sync cycle resumes from the first remaining `pending_sync` item.
- **Confirm while offline**: If the agent taps "Confirm & Sync" while the device has no connectivity, the expense is saved locally with `pending_sync` status. No error is shown — the form confirms successfully and sync proceeds when connectivity returns.

## Requirements *(mandatory)*

### Functional Requirements

**Review Form**

- **FR-001**: System MUST display the raw AI transcription text above the expense review form for cross-reference.
- **FR-002**: System MUST pre-fill all form fields (amount, vendor, category, project, notes) with AI-extracted values when the form opens.
- **FR-003**: Category field MUST offer these options: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other; selecting Other MUST reveal a free-text input.
- **FR-004**: The "Confirm & Sync" button MUST remain disabled until both the amount and vendor fields contain non-empty values.
- **FR-005**: Amount field MUST accept and display only Western (Latin) numerals regardless of device locale or language setting.
- **FR-006**: All form labels, placeholders, button text, and status messages MUST be provided in both Arabic and English via the i18n system.

**Diff Engine**

- **FR-007**: On confirm, the system MUST compare each field (vendor, category, project, amount) between the original AI output and the user's final submitted values.
- **FR-008**: For each field where the user value differs from the AI value, the system MUST create a LocalCorrection record in local storage.
- **FR-009**: Amount corrections MUST only be created when the absolute percentage difference between AI value and user value exceeds 5%.
- **FR-010**: Each correction event MUST trigger a glossary update: if an entry matching the corrected value exists, add the AI-provided value as an alias and increment usage_count; if no entry exists, create a new glossary entry with usage_count set to 1.
- **FR-011**: Glossary entries MUST have their last_used_at timestamp refreshed on every correction interaction.

**Autocomplete**

- **FR-012**: Vendor and Project fields MUST query local entity glossary and display matching suggestions as the user types.
- **FR-013**: Autocomplete suggestions MUST be sorted by usage_count in descending order (most-used first) and MUST display at most 5 suggestions at a time.
- **FR-014**: Autocomplete MUST operate fully offline with no network requests.

**Connectivity Detection**

- **FR-015**: The system MUST poll GET /health every 30 seconds while the app is foregrounded to determine connectivity; navigator.onLine MUST NOT be used.
- **FR-016**: The system MUST trigger a sync cycle when the app resumes from background via the visibilitychange event.
- **FR-017**: A "Sync Now" button MUST be present in the UI to allow the agent to manually trigger a sync cycle at any time.
- **FR-018**: The app header MUST display a connection status indicator (online/offline) in both Arabic and English.

**Upload Sync**

- **FR-019**: The sync service MUST retrieve all expenses with `pending_sync` status and upload each one as a multipart request containing the audio blob, image blob, and JSON metadata.
- **FR-020**: The backend expenses endpoint MUST return the existing record (HTTP 200) when a duplicate device_uuid is detected rather than creating a new record.
- **FR-021**: On successful expense upload, the local expense status MUST be updated to `synced`.
- **FR-022**: On upload failure, the local expense status MUST be set to `error` and an error message MUST be stored locally.
- **FR-023**: After expense uploads, the sync service MUST send all unsynced LocalCorrections to a batch corrections endpoint and mark each as synced locally upon success.
- **FR-024**: After corrections, the sync service MUST submit glossary updates to a dedicated sync endpoint using a merge strategy where the record with the higher usage_count wins.

**Resilience**

- **FR-025**: The sync queue MUST process expenses sequentially (one at a time) rather than in parallel.
- **FR-026**: Expenses and corrections that fail to sync MUST be retried automatically on the next sync cycle.
- **FR-027**: Items that fail repeatedly MUST apply exponential backoff between retry attempts, with a maximum backoff interval of 5 minutes.
- **FR-027b**: After 10 consecutive failed retry attempts, an expense or correction MUST be marked `permanently_failed` and removed from the active retry queue; it MUST remain visible in the UI with a distinct status.
- **FR-027c**: If the server returns an authentication error (HTTP 401) during sync, the sync cycle MUST abort immediately, all in-progress items MUST revert to `pending_sync`, and the user MUST be prompted to re-authenticate before sync resumes.
- **FR-028**: All sync operations (expense upload, corrections batch, glossary sync) MUST be idempotent and safe to retry without producing duplicate data.
- **FR-029**: The system MUST NOT use the Web Background Sync API; all sync operations MUST execute in the foreground only.

**Sync UI**

- **FR-030**: The UI MUST display a badge showing the count of expenses with `pending_sync` status.
- **FR-031**: The UI MUST show a progress indicator while a sync cycle is actively running.
- **FR-032**: The UI MUST display the timestamp of the last successful sync cycle.

### Key Entities

- **ExpenseReviewForm**: The in-progress review state for an AI-extracted expense. Holds the original AI output alongside current user-edited values for comparison on confirm.
- **LocalCorrection**: A record of a single field change between AI output and user submission. Attributes: expense identifier, field name, AI-provided value, user-corrected value, creation timestamp, synced flag.
- **EntityGlossary Entry**: A known vendor or project name used for autocomplete. Attributes: canonical name, aliases list, usage_count, last_used_at. Created or updated by the diff engine on each correction.
- **SyncQueueItem**: Metadata tracking an expense's upload lifecycle. Attributes: expense reference, retry_count, last_attempt_at, backoff_until, status (pending_sync / syncing / synced / error / permanently_failed). Items reaching 10 retries transition to permanently_failed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Field agents can review, correct, and confirm an AI-extracted expense in under 60 seconds for a typical entry.
- **SC-002**: Autocomplete suggestions appear within 200 milliseconds of the user typing, even with 1,000+ glossary entries stored on the device.
- **SC-003**: 100% of user-edited fields that meet correction thresholds are captured as LocalCorrections with no silent data loss.
- **SC-004**: Pending expenses begin uploading within 30 seconds of the app detecting restored connectivity.
- **SC-005**: Re-submitting the same expense to the server produces zero duplicate records.
- **SC-006**: After any sync failure, the app resumes uploading automatically on the next connectivity event without requiring user action.
- **SC-007**: All UI text renders correctly in both Arabic and English with zero untranslated strings visible to the user.
- **SC-008**: Expenses that reach the 10-retry limit are visually distinguished from pending/error items so agents can identify records requiring manual intervention.

## Assumptions

- The AI extraction output (`ExtractedExpense`) from Module 8 is available as structured data when the review form opens.
- The Dexie store from Module 4 already has `expenses`, `corrections`, and `entityGlossary` tables with compatible schemas.
- Audio and image blobs are already attached to the local expense record before the review form is displayed.
- The backend /health endpoint responds quickly enough to be polled every 30 seconds without affecting user experience.
- Backend sync endpoints (POST /api/expenses, POST /api/corrections/batch, POST /api/glossary/sync) are implemented as part of this module.
- Category values are fixed for v1; "Other" with free-text is the only extensible option.
- A stable device UUID is already generated and persisted locally from a prior module.
