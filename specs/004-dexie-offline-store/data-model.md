# Data Model: Dexie.js Offline Store

**Feature**: 004-dexie-offline-store | **Date**: 2026-03-26

## Overview

Three IndexedDB tables managed by Dexie.js v4.x, mirroring the PostgreSQL backend schema (Module 2) for eventual sync. All primary keys are device-generated UUID v4 strings (not auto-increment).

## Entities

### 1. LocalExpense

The primary data entity — a field expense captured on-device.

| Field | Type | Indexed | Required | Description |
|-------|------|---------|----------|-------------|
| `device_uuid` | `string` | ✅ PK | Yes | UUID v4, device-generated. Primary key. |
| `employee_id` | `number` | ✅ Yes | Yes | From authenticated session (AuthContext). |
| `amount` | `number \| null` | No | No | Expense amount (set after AI extraction or manual entry). |
| `currency` | `string \| null` | No | No | ISO 4217 currency code (e.g., "EGP", "USD"). |
| `vendor` | `string \| null` | No | No | Vendor/merchant name. |
| `category` | `string \| null` | No | No | Expense category. |
| `description` | `string \| null` | No | No | Free-text description. |
| `expense_date` | `string \| null` | No | No | Date of the expense (ISO 8601 date string). |
| `audio_blob` | `Blob \| null` | No | No | Raw audio recording. Up to 10MB. |
| `audio_mime_type` | `string \| null` | No | No | MIME type of audio (e.g., "audio/webm", "audio/mp4"). Constitution V requirement. |
| `image_blob` | `Blob \| null` | No | No | Receipt photo. Up to 5MB. |
| `extracted_data` | `ExtractedExpense \| null` | No | No | Structured AI extraction output (nested object). |
| `status` | `ExpenseStatus` | ✅ Yes | Yes | Sync status. Default: `"draft"`. |
| `synced_at` | `Date \| null` | ✅ Yes | No | Timestamp when synced to server. Used for auto-purge (30-day cutoff). |
| `created_at` | `Date` | ✅ Yes | Yes | Creation timestamp. |
| `updated_at` | `Date` | No | Yes | Last modification timestamp. |

**Dexie schema string**: `device_uuid, employee_id, status, synced_at, created_at`

**Indexes rationale**:
- `device_uuid` — Primary key (unique by definition)
- `employee_id` — Filter expenses by employee (FR-011)
- `status` — Filter by sync status (FR-011), count pending (FR-012)
- `synced_at` — Auto-purge query: find synced expenses older than 30 days (FR-017)
- `created_at` — Sort by creation date (FR-003)

### 2. LocalCorrection

A record of a user correction to an AI-extracted field value.

| Field | Type | Indexed | Required | Description |
|-------|------|---------|----------|-------------|
| `id` | `string` | ✅ PK | Yes | UUID v4, device-generated. |
| `expense_device_uuid` | `string` | ✅ Yes | Yes | Reference to parent LocalExpense. |
| `field_name` | `string` | ✅ Yes | Yes | Name of the corrected field (e.g., "amount", "vendor"). |
| `original_value` | `string` | No | Yes | AI-extracted value before correction. |
| `corrected_value` | `string` | No | Yes | User-corrected value. |
| `is_synced` | `number` | ✅ Yes | Yes | 0 = not synced, 1 = synced. (IndexedDB lacks boolean indexes; use 0/1.) |
| `created_at` | `Date` | No | Yes | When the correction was made. |

**Dexie schema string**: `id, expense_device_uuid, field_name, is_synced`

**Indexes rationale**:
- `id` — Primary key
- `expense_device_uuid` — Query all corrections for an expense (FR-004)
- `field_name` — Query corrections by field (FR-004)
- `is_synced` — Find unsynced corrections for sync upload

### 3. LocalGlossaryEntry

A known entity value for auto-completion and AI accuracy improvement.

| Field | Type | Indexed | Required | Description |
|-------|------|---------|----------|-------------|
| `id` | `string` | ✅ PK | Yes | UUID v4, device-generated. |
| `field_name` | `string` | ✅ Yes | Yes | Which field this entry applies to (e.g., "vendor", "category"). |
| `canonical_value` | `string` | ✅ Yes | Yes | The canonical/standard value. |
| `aliases` | `string[]` | No | Yes | Known aliases and variations. Default: `[]`. |
| `usage_count` | `number` | ✅ Yes | Yes | How often this entity has been used. Default: `0`. |
| `created_at` | `Date` | No | Yes | Creation timestamp. |

**Dexie schema string**: `id, field_name, canonical_value, usage_count`

**Indexes rationale**:
- `id` — Primary key
- `field_name` — Query entries by field (FR-005)
- `canonical_value` — Look up by exact value
- `usage_count` — Sort by frequency (descending) for autocomplete ranking (FR-005)

### 4. ExtractedExpense (Embedded Object — Not a Table)

Structured output from AI voice/image processing. Stored as a nested object within `LocalExpense.extracted_data`.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `amount` | `number \| null` | No | Parsed amount. |
| `currency` | `string \| null` | No | Parsed currency code. |
| `vendor` | `string \| null` | No | Parsed vendor name. |
| `category` | `string \| null` | No | Parsed category. |
| `expense_date` | `string \| null` | No | Parsed date (ISO 8601). |
| `description` | `string \| null` | No | Parsed description/notes. |

## Status State Machine

```
          ┌─────────────────────┐
          │       draft         │
          └─────────┬───────────┘
                    │
                    ▼
          ┌─────────────────────┐
     ┌───►│    pending_sync     │
     │    └───────┬─────┬───────┘
     │            │     │
     │            ▼     ▼
     │    ┌───────┐   ┌───────┐
     └────│ error │   │synced │  (terminal)
          └───────┘   └───────┘
```

**Valid transitions**:
| From | To | Trigger |
|------|----|---------|
| `draft` | `pending_sync` | User submits expense for sync |
| `pending_sync` | `synced` | Server confirms receipt |
| `pending_sync` | `error` | Sync attempt fails |
| `error` | `pending_sync` | User retries sync |

**Invalid transitions** (rejected with error):
- `synced` → any state (terminal, no backward transitions)
- `draft` → `synced` (must go through `pending_sync`)
- `draft` → `error` (must go through `pending_sync`)
- Any self-transition (e.g., `draft` → `draft`)

## Type Definitions

```typescript
type ExpenseStatus = 'draft' | 'pending_sync' | 'synced' | 'error';

interface ExtractedExpense {
  amount: number | null;
  currency: string | null;
  vendor: string | null;
  category: string | null;
  expense_date: string | null;
  description: string | null;
}

interface LocalExpense {
  device_uuid: string;
  employee_id: number;
  amount: number | null;
  currency: string | null;
  vendor: string | null;
  category: string | null;
  description: string | null;
  expense_date: string | null;
  audio_blob: Blob | null;
  audio_mime_type: string | null;
  image_blob: Blob | null;
  extracted_data: ExtractedExpense | null;
  status: ExpenseStatus;
  synced_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface LocalCorrection {
  id: string;
  expense_device_uuid: string;
  field_name: string;
  original_value: string;
  corrected_value: string;
  is_synced: number; // 0 or 1
  created_at: Date;
}

interface LocalGlossaryEntry {
  id: string;
  field_name: string;
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  created_at: Date;
}
```

## Relationships

- `LocalExpense.employee_id` → references authenticated employee from `AuthContext.employee.id`
- `LocalCorrection.expense_device_uuid` → references `LocalExpense.device_uuid` (no foreign key enforcement in IndexedDB; enforced in service layer)
- `LocalExpense.extracted_data` → embeds `ExtractedExpense` as nested object (not a separate table)
- `LocalGlossaryEntry` → standalone, no foreign key relationships

## Auto-Purge Rule

Expenses where `status === 'synced'` AND `synced_at <= (now - 30 days)` are hard-deleted on:
1. App startup
2. Every 6 hours while app is open

Boundary: inclusive (exactly 30 days old → purged).
