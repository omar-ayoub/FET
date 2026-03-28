# Data Model: Review & Edit UX with Diff Engine + Sync Engine

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27

---

## Overview

Module 9 does not introduce new database tables. It extends existing entities with new fields for retry tracking and status alignment, and defines the data flow between the frontend Dexie store and the backend PostgreSQL database.

---

## 1. Frontend — Dexie.js Schema Changes

The existing `expenses` table requires two new indexed fields for retry tracking. No schema version bump cascade is needed for `corrections` or `entityGlossary`.

### 1.1 `expenses` table — New Fields

```typescript
// Addition to existing LocalExpense interface in src/db/types.ts

interface LocalExpense {
  // --- existing fields (from Module 4) ---
  device_uuid: string;         // primary key
  employee_id: number;
  amount: number | null;
  currency: string;
  vendor: string | null;
  category: string | null;     // e.g., "food_beverage", "other:custom text"
  project: string | null;
  notes: string | null;
  audio_blob: Blob | null;
  audio_mime_type: string | null;
  image_blob: Blob | null;
  raw_transcription: string | null;
  ai_extraction: AIExtractionSnapshot | null;  // snapshot of original AI values
  status: ExpenseStatus;
  created_at: Date;
  synced_at: Date | null;

  // --- NEW fields for Module 9 ---
  retry_count: number;          // 0 by default
  backoff_until: Date | null;   // null = eligible for immediate retry
  last_failed_at: Date | null;  // last failure timestamp
  failure_reason: string | null; // last error message for UI display
}
```

### 1.2 `AIExtractionSnapshot` — New Interface

Stores the original AI output at review time so the diff engine can compare user edits at confirm time.

```typescript
interface AIExtractionSnapshot {
  amount: number | null;
  vendor: string | null;
  category: string | null;
  project: string | null;
  notes: string | null;
}
```

### 1.3 `ExpenseStatus` — Unchanged

The existing status enum already covers all required states:

```typescript
type ExpenseStatus = 'draft' | 'pending_sync' | 'synced' | 'error' | 'permanently_failed';
```

> Note: If `permanently_failed` is not yet in the Module 4 type, it must be added here.

### 1.4 `LocalCorrection` — Unchanged

```typescript
interface LocalCorrection {
  id?: number;                   // auto-increment
  expense_device_uuid: string;   // FK → expenses.device_uuid
  field_name: string;            // 'vendor' | 'category' | 'project' | 'amount' | 'notes'
  original_value: string;        // AI-provided value (maps to ai_value in backend)
  corrected_value: string;       // User-corrected value (maps to human_value in backend)
  created_at: Date;
  is_synced: boolean;            // false until successfully uploaded
}
```

### 1.5 `LocalGlossaryEntry` — Unchanged

```typescript
interface LocalGlossaryEntry {
  id?: number;
  field_name: string;            // 'vendor' | 'project'
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  last_used_at: Date;
}
```

### 1.6 Dexie Schema Version Bump

The `expenses` table requires a version bump to add the new indexed fields:

```typescript
// src/db/database.ts
db.version(2).stores({
  expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
  corrections: '++id, expense_device_uuid, field_name, is_synced',
  entityGlossary: '++id, field_name, canonical_value, usage_count',
});
```

> `backoff_until` is added to the index so the sync service can efficiently filter `backoff_until < now`.

---

## 2. Backend — PostgreSQL Schema Changes

### 2.1 `expenses` Table — Status Enum Extension

The existing `status` column uses a PostgreSQL enum. A migration is required to add new values:

**Current enum values** (from Module 2):
```
pending | processing | completed | failed
```

**New enum values** (aligned with frontend):
```
draft | pending_sync | synced | error | permanently_failed
```

**Migration approach**: Add new values to the existing enum type via `ALTER TYPE`. Existing rows retain their current status; no data migration needed unless old rows must be mapped to new statuses.

### 2.2 `expenses` Table — New Columns

```sql
ALTER TABLE expenses
  ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN last_failed_at TIMESTAMPTZ,
  ADD COLUMN failure_reason TEXT;
```

### 2.3 `corrections` Table — Naming Reference

The existing `corrections` table columns:
```
ai_value     TEXT   -- corresponds to LocalCorrection.original_value
human_value  TEXT   -- corresponds to LocalCorrection.corrected_value
```
**No column rename**. The mapping is handled in the frontend sync service and API schemas.

### 2.4 `entity_glossary` Table — No Changes

The existing table handles aliases as JSONB, which supports the union merge strategy during sync.

---

## 3. API Request / Response Schemas

### 3.1 `POST /api/expenses` — Expense Upload

**Request** (multipart/form-data):

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `audio_blob` | binary | YES | Audio file (webm/mp4/ogg) |
| `image_blob` | binary | NO | JPEG image (nullable) |
| `metadata` | JSON string | YES | See below |

**`metadata` JSON structure**:
```json
{
  "device_uuid": "uuid-v4-string",
  "employee_id": 42,
  "amount": 150.00,
  "currency": "EGP",
  "vendor": "Carrefour",
  "category": "food_beverage",
  "project": "Project Alpha",
  "notes": "Team lunch",
  "raw_transcription": "paid 150 EGP at Carrefour for team lunch",
  "created_at": "2026-03-27T12:00:00Z"
}
```

**Response** (HTTP 200 — both new and duplicate):
```json
{
  "id": 101,
  "device_uuid": "uuid-v4-string",
  "status": "pending_sync",
  "created": true
}
```

> `created: false` when returning an existing record (idempotent behavior).

---

### 3.2 `POST /api/corrections/batch` — Batch Corrections Upload

**Request** (application/json):
```json
{
  "corrections": [
    {
      "expense_device_uuid": "uuid-v4-string",
      "field_name": "vendor",
      "ai_value": "Café Abc",
      "human_value": "Café ABC",
      "created_at": "2026-03-27T12:01:00Z"
    }
  ]
}
```

**Response** (HTTP 200):
```json
{
  "synced_count": 1,
  "skipped_count": 0
}
```

> Skipped = duplicate corrections (same expense_device_uuid + field_name + ai_value combination).

---

### 3.3 `POST /api/glossary/sync` — Glossary Sync

**Request** (application/json):
```json
{
  "entries": [
    {
      "field_name": "vendor",
      "canonical_value": "Café ABC",
      "aliases": ["Café Abc", "cafe abc"],
      "usage_count": 5,
      "last_used_at": "2026-03-27T12:00:00Z"
    }
  ]
}
```

**Response** (HTTP 200):
```json
{
  "merged_count": 1,
  "created_count": 0
}
```

> Merge strategy: if `canonical_value + field_name` exists, keep the record with higher `usage_count`, union `aliases`, take the more recent `last_used_at`.

---

## 4. Frontend State Entities

### 4.1 `ExpenseReviewFormState`

The in-memory state managed by the `ReviewForm` component:

```typescript
interface ExpenseReviewFormState {
  // Read-only reference (snapshot of AI extraction values)
  aiValues: AIExtractionSnapshot;
  rawTranscription: string;

  // User-editable fields (initialized from aiValues)
  amount: string;               // string for controlled input
  vendor: string;
  category: string;             // e.g., 'food_beverage' or 'other'
  customCategory: string;       // shown when category === 'other'
  project: string;
  notes: string;

  // Derived
  isConfirmEnabled: boolean;    // amount && vendor non-empty
  isDirty: boolean;             // any field differs from aiValues
}
```

### 4.2 `SyncState`

Global sync state exposed by `useHealthPoller` and `useSyncService`:

```typescript
interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  pendingCount: number;
  permanentlyFailedCount: number;
}
```

---

## 5. Category Enum

Fixed in v1. Stored as these values in Dexie and PostgreSQL:

| Display (EN) | Display (AR) | Stored Value |
|---|---|---|
| Food & Beverage | أغذية ومشروبات | `food_beverage` |
| Transport | مواصلات | `transport` |
| Supplies | مستلزمات | `supplies` |
| Venue | مكان | `venue` |
| Equipment | معدات | `equipment` |
| Printing | طباعة | `printing` |
| Staff | موظفون | `staff` |
| Other | أخرى | `other` + free-text → stored as `other:<text>` |

---

## 6. Data Flow Diagram

```
RecordPage (Modules 5-6)
  └── Records audio + photo → saves LocalExpense (status: draft)
         ↓
  AI Process (Module 8)
  └── Transcription + Extraction → updates expense with ai_extraction snapshot
         ↓
  ReviewForm (Module 9 — this feature)
  ├── Pre-fills form with ai_extraction values
  ├── User edits → diffEngine(aiValues, userValues) → LocalCorrection[]
  ├── glossaryService.upsertOnCorrection() → updates LocalGlossaryEntry
  └── Confirm → expense.status = 'pending_sync'
         ↓
  SyncService (Module 9 — this feature)
  ├── 30s poll / visibilitychange / manual → checks /health
  ├── For each pending_sync expense:
  │   ├── Verify blobs exist
  │   ├── POST /api/expenses (multipart)
  │   └── expense.status = 'synced' | 'error'
  ├── POST /api/corrections/batch (unsynced corrections)
  └── POST /api/glossary/sync (all entries with usage_count)
```
