# Research: Review & Edit UX with Diff Engine + Sync Engine

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27
**Status**: Complete

---

## Decision 1: Blob Storage for Audio/Image Uploads

**Decision**: Store audio and image blobs on the backend server's local filesystem (`/app/uploads/`) inside the Docker container, with paths recorded in the `expenses` table (`audio_path`, `image_path` columns).

**Rationale**: The spec assumes audio/image blobs are already attached to the expense in Dexie.js before the review form opens. The backend `Expense` model already has `audio_path` and `image_path` string columns. For v1, local filesystem is the simplest viable approach — no S3 credentials, no bucket setup. The Docker Compose volume mounts the uploads directory for persistence across container restarts.

**Alternatives Considered**:
- **S3 / object storage**: Production-grade but requires credentials, IAM setup, and SDK integration. Out of scope for v1.
- **Base64 JSON upload**: Avoids multipart complexity but inflates payload size 33% and breaks streaming; rejected for audio files.

---

## Decision 2: Expense Status Enum Alignment (Backend ↔ Frontend)

**Decision**: Extend the backend `Expense.status` PostgreSQL enum to include `pending_sync`, `error`, and `permanently_failed` to match the Dexie `ExpenseStatus` type on the frontend.

**Rationale**: The existing backend model uses `pending | processing | completed | failed`. The frontend uses `draft | pending_sync | synced | error`. For the sync endpoint to return an expense status the frontend can interpret, they must share vocabulary. The backend will be updated via Alembic migration. The canonical set is: `draft`, `pending_sync`, `synced`, `error`, `permanently_failed`.

**Alternatives Considered**:
- **Mapping at the API boundary**: Transform backend enum to frontend enum in the response schema. Adds translation layer with no benefit — increases bug surface.
- **Keep separate and document the mapping**: Increases cognitive overhead for all future sync work; rejected.

---

## Decision 3: Correction Field Naming (Schema Bridge)

**Decision**: The frontend Dexie `LocalCorrection` uses `original_value` / `corrected_value`. The backend `Correction` model uses `ai_value` / `human_value`. The `POST /api/corrections/batch` request schema will use **`ai_value` / `human_value`** (matching the backend DB column names). The frontend sync service will map `original_value → ai_value` and `corrected_value → human_value` at the point of upload.

**Rationale**: Backend naming (`ai_value` / `human_value`) is more descriptive of the data semantics and matches the database columns. Changing the Dexie schema would require a Dexie version migration and break existing data. The mapping is a single-point translation in the sync service.

**Alternatives Considered**:
- **Rename backend columns**: Requires Alembic migration and changes to `context_repo.py`. Not worth it when only one translation point is needed.
- **Use generic `from_value` / `to_value`**: Too abstract; loses semantic meaning.

---

## Decision 4: Diff Engine — Amount Threshold (5%)

**Decision**: Amount corrections are only recorded when `|user_amount - ai_amount| / ai_amount > 0.05`. If `ai_amount` is null or 0, treat any user entry as a correction.

**Rationale**: Spec explicitly states the 5% rule (FR-009, Constitution §III). The edge case of null `ai_amount` must not cause a division-by-zero crash; the simplest safe behavior is to always record when the AI had no value.

**Implementation**: Pure function `isAmountCorrection(aiAmount: number | null, userAmount: number): boolean`.

---

## Decision 5: Retry / Exponential Backoff Strategy

**Decision**:
- Initial backoff: 30 seconds (matches the polling interval — no retry sooner than one cycle)
- Formula: `Math.min(30 * 2^(retryCount - 1), 300)` seconds
- Maximum: 5 minutes (300 seconds) per spec
- Maximum retries: 10 → mark `permanently_failed`
- `backoff_until` timestamp stored in Dexie `SyncQueueItem`-like fields on the expense record

**Rationale**: Starting at 30s aligns backoff with the polling interval so no special timing logic is needed — a failed item simply won't be picked up again until its `backoff_until` has passed, which naturally happens on the next poll cycle.

**Retry schedule** (approximate):
| Retry | Backoff |
|-------|---------|
| 1 | 30s |
| 2 | 60s |
| 3 | 2m |
| 4 | 4m |
| 5–10 | 5m (capped) |

---

## Decision 6: Health Polling Implementation

**Decision**: Use a custom `useHealthPoller()` React hook implementing:
1. `setInterval` at 30,000ms while the document is visible
2. `visibilitychange` event listener to fire immediately on app resume
3. Manual trigger via a callback returned from the hook (used by "Sync Now" button)
4. State: `{ isOnline: boolean, lastCheckedAt: Date | null }`

**Rationale**: Constitution §I explicitly bans `navigator.onLine` and Background Sync API. Polling the `/health` endpoint is the only compliant method. `visibilitychange` handles the iOS PWA "wake from background" scenario.

**Why not `useEffect` with `setTimeout` recursion?**: Recursive `setTimeout` with cleanup is harder to cancel reliably and risks memory leaks; `setInterval` with a `useEffect` cleanup is straightforward and battle-tested.

---

## Decision 7: Sync Order and Sequential Processing

**Decision**: Sync cycle processes in this strict order, one expense at a time:
1. Filter expenses where `status === 'pending_sync'` AND (`backoff_until` is null OR `backoff_until < now`)
2. For each expense (sequential — no Promise.all):
   a. Verify audio blob + image blob exist in Dexie; if missing → set `error`, skip
   b. Upload multipart to `POST /api/expenses`
   c. On success → set `synced`
   d. On 401 → abort entire cycle, revert all `syncing` items to `pending_sync`, prompt re-auth
   e. On other failure → set `error`, increment `retry_count`, set `backoff_until`
3. After all expenses: batch upload unsynced corrections to `POST /api/corrections/batch`
4. After corrections: sync glossary entries to `POST /api/glossary/sync`

**Rationale**: Sequential processing (FR-025) prevents race conditions on a mobile device with intermittent connectivity. Abort-on-401 (FR-027c) prevents partial uploads when auth expires.

---

## Decision 8: Glossary Merge Strategy

**Decision**: On `POST /api/glossary/sync`, the backend uses a **usage_count wins** strategy: if an entry with the same `field_name + canonical_value` already exists in the backend, the record with the higher `usage_count` is kept; `aliases` arrays are merged (union); `last_used_at` takes the more recent timestamp.

**Rationale**: Constitution §VI specifies corrections sync alongside expenses. The spec (FR-024) states "merge strategy where the record with the higher usage_count wins." The backend must handle the case where the same canonical_value was created independently on multiple devices.

---

## Decision 9: Category "Other" Free-Text

**Decision**: The `category` field in the review form is a `<select>` with 8 fixed options (Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other). When "Other" is selected, a `<input type="text">` appears below for a custom category. The expense is stored with `category = "other:<user_text>"` in Dexie and uploaded as-is to the backend.

**Rationale**: The spec (FR-003) requires "Other" with free-text. Prefixing with `"other:"` distinguishes free-text entries from canonical category values in queries and analytics without adding a new DB column.

**Alternatives Considered**:
- **Separate `custom_category` column**: Adds DB complexity for a v1 edge case; rejected.
- **Store as-is**: Risk of collision if someone types "Food & Beverage" as a custom entry; the prefix prevents this.

---

## Decision 10: Autocomplete Implementation

**Decision**: Custom dropdown below the Vendor/Project inputs, rendered using a `<ul>` positioned absolutely. No third-party autocomplete library. Debounce input at 150ms. Query Dexie `entityGlossary` table directly using `useLiveQuery` filtered by `field_name` and `canonical_value.startsWith(input)`, sorted by `usage_count DESC`, limited to 5.

**Rationale**: Offline operation is mandatory (FR-014). Any network-based autocomplete is non-compliant. Dexie's `startsWith` index scan on `canonical_value` is fast enough for SC-002 (<200ms) even with 1,000+ entries. A custom dropdown keeps bundle size minimal.

**Alternatives Considered**:
- **Fuse.js fuzzy search**: Better UX for typos but adds ~10KB and fuzzy matching on 1k entries may exceed 200ms without indexing. Can be added in v2.
- **react-select or downshift**: Good for a11y but heavy; the custom implementation will handle ARIA attributes.

---

## Research Summary

All clarification questions from the spec have been resolved. No blockers remain before implementation. Key cross-cutting decisions:

| Concern | Decision |
|---------|----------|
| Blob storage | Local filesystem, Docker volume mounted |
| Status enum | Aligned: `draft | pending_sync | synced | error | permanently_failed` |
| Correction naming | Frontend maps `original_value → ai_value` at sync time |
| Amount threshold | 5% rule, null AI value always triggers correction |
| Retry backoff | 30s base, 2× per retry, 5m cap, 10 retries → permanently_failed |
| Health polling | `setInterval` 30s + `visibilitychange` event |
| Sync order | Sequential: expenses → corrections → glossary |
| Glossary merge | Higher `usage_count` wins, aliases union, latest `last_used_at` |
| Category "Other" | Stored as `"other:<text>"` prefix |
| Autocomplete | Custom Dexie query, debounced 150ms, max 5 results |
