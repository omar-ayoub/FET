# Data Model: Backend Foundation & Database

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25
**Status**: Complete

---

## Entity Overview

The backend schema consists of exactly 4 PostgreSQL tables (constitutionally mandated). All models use SQLAlchemy 2.0+ `DeclarativeBase` with `Mapped[]` and `mapped_column()`.

```
┌──────────────┐       ┌──────────────────┐       ┌──────────────────┐
│  employees   │──1:N──│    expenses       │──1:N──│   corrections    │
│              │       │                  │       │  (via device_uuid)│
└──────────────┘       └──────────────────┘       └──────────────────┘
       │                                                   │
       └────────────────────1:N────────────────────────────┘
                                                 (employee who corrected)

┌──────────────────┐
│  entity_glossary │  (standalone — no FK relationships)
└──────────────────┘
```

---

## Entity 1: Employee

**Purpose**: Represents a field worker who captures expenses. Has a hashed credential (PIN) for future authentication (Module 3), a display name, and an active/inactive status.

**Table Name**: `employees`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `INTEGER` | PK, auto-increment | Server-assigned primary key |
| `pin_hash` | `VARCHAR(255)` | NOT NULL | bcrypt-hashed 4-digit PIN (Module 3 populates; placeholder value for Module 2) |
| `name` | `VARCHAR(100)` | NOT NULL | Employee display name |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Active/inactive status for soft-delete |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `now()` | Record creation timestamp |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `now()`, ON UPDATE `now()` | Last modification timestamp |

**Indexes**:
- PK index on `id` (automatic)

**Relationships**:
- One employee → many expenses (`expenses.employee_id` FK)
- One employee → many corrections (`corrections.employee_id` FK)

**Validation Rules**:
- `name` must be 1–100 characters, non-empty after trimming
- `pin_hash` must be present (bcrypt format validation deferred to Module 3)
- `is_active` defaults to `true` on creation

**Notes**:
- No unique constraint on `name` — multiple employees may share names
- `pin_hash` column exists in Module 2 schema but authentication logic is Module 3
- `updated_at` uses a database-level trigger or SQLAlchemy event to auto-update

---

## Entity 2: Expense

**Purpose**: The central data record — a single expense captured by a field worker. Contains financial data, media references, AI transcription data, and a processing status with four lifecycle states.

**Table Name**: `expenses`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `INTEGER` | PK, auto-increment | Server-assigned primary key |
| `device_uuid` | `UUID` | NOT NULL, UNIQUE | Device-generated UUID for offline-first creation and idempotent sync (Principle VI) |
| `employee_id` | `INTEGER` | NOT NULL, FK → `employees.id` | Reference to the employee who created the expense |
| `amount` | `NUMERIC(10, 2)` | NOT NULL | Monetary amount with 2-decimal fixed-point precision (FR-010) |
| `currency` | `VARCHAR(3)` | NOT NULL, DEFAULT `'EGP'` | ISO 4217 currency code |
| `vendor` | `VARCHAR(255)` | NULLABLE | Vendor/merchant name |
| `category` | `VARCHAR(100)` | NULLABLE | Expense category |
| `project` | `VARCHAR(100)` | NULLABLE | Associated project name |
| `notes` | `TEXT` | NULLABLE | Additional notes |
| `audio_path` | `VARCHAR(500)` | NULLABLE | Path to audio recording file |
| `image_path` | `VARCHAR(500)` | NULLABLE | Path to receipt image file |
| `raw_transcription` | `TEXT` | NULLABLE | Raw text from voice transcription |
| `status` | `ENUM('pending','processing','completed','failed')` | NOT NULL, DEFAULT `'pending'` | Processing lifecycle status |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `now()` | Record creation timestamp |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `now()`, ON UPDATE `now()` | Last modification timestamp |

**Indexes**:
- PK index on `id` (automatic)
- UNIQUE index on `device_uuid` (FR-004 — idempotent sync enforcement)
- B-tree index on `employee_id` (FK join performance)
- B-tree index on `status` (filter by processing state)
- B-tree index on `created_at` (date range queries)
- Composite index on `(employee_id, status)` (employee's expenses by state)
- Composite index on `(employee_id, created_at)` (employee's expenses by date range)

**Relationships**:
- Many expenses → one employee (`employee_id` FK with ON DELETE RESTRICT)
- One expense → many corrections (via `corrections.expense_device_uuid` referencing `device_uuid`)

**State Transitions**:
```
                    ┌──────────────┐
    Created ──────► │   pending    │ (default — created offline, awaiting sync)
                    └──────┬───────┘
                           │ sync + AI extraction starts
                    ┌──────▼───────┐
                    │  processing  │ (synced, AI extraction in progress)
                    └──────┬───────┘
                           │
              ┌────────────┼────────────┐
              │                         │
       ┌──────▼───────┐         ┌──────▼───────┐
       │  completed   │         │    failed    │
       │ (ready for   │         │ (needs retry │
       │   review)    │         │ or manual)   │
       └──────────────┘         └──────┬───────┘
                                       │ retry
                                ┌──────▼───────┐
                                │  processing  │
                                └──────────────┘
```

**Validation Rules**:
- `device_uuid` must be a valid UUID v4 format
- `amount` must be > 0 (application-level; DB allows 0 for edge cases)
- `currency` must be a 3-letter ISO 4217 code
- `status` can only be one of the 4 enum values
- `employee_id` must reference an existing, active employee

**Notes**:
- `device_uuid` UNIQUE constraint is the database-side enforcement of idempotent sync (Principle VI)
- `ON DELETE RESTRICT` on employee FK prevents accidental deletion of employees with expense history
- `status` uses PostgreSQL native ENUM type (`expense_status_enum`) for type safety and storage efficiency

---

## Entity 3: Correction

**Purpose**: Records a human correction to an AI-extracted field. Links to one expense (via device UUID) and one employee. Tracks what the AI suggested vs. what the human corrected it to, plus the original transcription context. Feeds the self-learning AI loop (Constitution Principle III, Layer 1).

**Table Name**: `corrections`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `INTEGER` | PK, auto-increment | Server-assigned primary key |
| `expense_device_uuid` | `UUID` | NOT NULL, FK → `expenses.device_uuid` | Links to the expense being corrected (via device UUID for offline-first compatibility) |
| `field_name` | `VARCHAR(50)` | NOT NULL | Name of the corrected field (e.g., 'vendor', 'category', 'amount', 'project') |
| `ai_value` | `TEXT` | NOT NULL | The value AI originally extracted |
| `human_value` | `TEXT` | NOT NULL | The value the human corrected it to |
| `transcription_context` | `TEXT` | NULLABLE | Relevant portion of the raw transcription for this field |
| `employee_id` | `INTEGER` | NOT NULL, FK → `employees.id` | The employee who made the correction |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `now()` | Timestamp of the correction |

**Indexes**:
- PK index on `id` (automatic)
- B-tree index on `expense_device_uuid` (lookup corrections for an expense)
- B-tree index on `employee_id` (corrections by employee)

**Relationships**:
- Many corrections → one expense (`expense_device_uuid` FK → `expenses.device_uuid`, ON DELETE CASCADE)
- Many corrections → one employee (`employee_id` FK → `employees.id`, ON DELETE RESTRICT)

**Validation Rules**:
- `field_name` must be one of the recognized expense fields ('amount', 'vendor', 'category', 'project', 'notes')
- `ai_value` and `human_value` must differ (application-level — don't store non-corrections)
- Amount corrections: only record when difference exceeds 5% (Constitution Principle III)

**Notes**:
- FK references `expenses.device_uuid` (not `expenses.id`) because corrections are created alongside expenses on the device before sync — the server-assigned `id` doesn't exist yet
- `ON DELETE CASCADE` from expenses: if an expense is deleted, its corrections are meaningless
- No unique constraint on `(expense_device_uuid, field_name)` — multiple corrections for the same field are allowed (e.g., corrected twice)

---

## Entity 4: Entity Glossary

**Purpose**: A lookup table of canonical entity names (vendors, categories, projects) with aliases and usage frequency. Built from correction data over time. Used for autocomplete and dynamic prompt injection in AI extraction (Constitution Principle III, Layers 2 & 3).

**Table Name**: `entity_glossary`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `INTEGER` | PK, auto-increment | Server-assigned primary key |
| `field_name` | `VARCHAR(50)` | NOT NULL | Which expense field this entry applies to (e.g., 'vendor', 'category', 'project') |
| `canonical_value` | `VARCHAR(255)` | NOT NULL | The canonical/correct name (e.g., "Carrefour Maadi") |
| `aliases` | `JSONB` | NOT NULL, DEFAULT `'[]'` | List of alternative names/spellings that map to this canonical value |
| `usage_count` | `INTEGER` | NOT NULL, DEFAULT `0` | Number of times this entity has been used (drives prompt injection ranking) |
| `last_used_at` | `TIMESTAMP WITH TIME ZONE` | NULLABLE | Timestamp of last usage (for recency-based ranking) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Active/inactive status for soft-delete |

**Indexes**:
- PK index on `id` (automatic)
- B-tree index on `field_name` (lookup by field type)
- Composite UNIQUE index on `(field_name, canonical_value)` (prevent duplicate entries per field)

**Relationships**:
- None — standalone lookup table. Populated from correction data by application logic (Module 8+).

**Validation Rules**:
- `field_name` must be one of the recognized expense fields ('vendor', 'category', 'project')
- `canonical_value` must be 1–255 characters, non-empty after trimming
- `aliases` must be a JSON array of strings
- `usage_count` must be >= 0

**Notes**:
- `JSONB` for aliases allows flexible storage of variable-length alias lists without a junction table
- `usage_count` is the primary ranking field for "top 30 glossary entries" in AI prompt injection (Principle III, Layer 3)
- `last_used_at` provides secondary ranking (recency) when usage counts are equal
- The unique constraint on `(field_name, canonical_value)` prevents, e.g., two "Carrefour Maadi" entries under "vendor"

---

## Common Patterns

### Timestamp Mixin

All tables share `created_at` and `updated_at` columns. Implement as a SQLAlchemy mixin:

```
class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now()
    )
```

### Soft Delete

`employees` and `entity_glossary` use `is_active` for soft-delete. Application queries should filter by `is_active = true` by default.

### PostgreSQL Custom Types

One custom ENUM type is created at the database level:

- `expense_status_enum`: `('pending', 'processing', 'completed', 'failed')`

This type is created by the initial Alembic migration and referenced by `expenses.status`.

---

## Referential Integrity Summary

| FK Constraint | From | To | On Delete |
|---------------|------|----|-----------|
| `fk_expenses_employee` | `expenses.employee_id` | `employees.id` | RESTRICT |
| `fk_corrections_expense` | `corrections.expense_device_uuid` | `expenses.device_uuid` | CASCADE |
| `fk_corrections_employee` | `corrections.employee_id` | `employees.id` | RESTRICT |

**Rationale**:
- RESTRICT on employee references: Prevent accidental deletion of employees who have expense/correction history. Deactivation (`is_active = false`) should be used instead.
- CASCADE on expense-to-corrections: Corrections are meaningless without their parent expense. Deleting an expense should clean up its corrections.
