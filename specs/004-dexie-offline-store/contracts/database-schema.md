# Contract: Dexie.js Database Schema

**Module**: 004-dexie-offline-store | **Version**: 1.0

## Database Identity

- **Database name**: `PillarsVoiceOps`
- **Library**: Dexie.js v4.x
- **Initial version**: 1

## Table Schemas

Schema strings use Dexie's index syntax. Only indexed fields are listed — all other fields are stored but not queryable by index.

### expenses

```
device_uuid, employee_id, status, synced_at, created_at
```

- `device_uuid` — Primary key (string, UUID v4)
- `employee_id` — Non-unique index (number)
- `status` — Non-unique index (string: `draft | pending_sync | synced | error`)
- `synced_at` — Non-unique index (Date | null)
- `created_at` — Non-unique index (Date)

### corrections

```
id, expense_device_uuid, field_name, is_synced
```

- `id` — Primary key (string, UUID v4)
- `expense_device_uuid` — Non-unique index (string)
- `field_name` — Non-unique index (string)
- `is_synced` — Non-unique index (number: 0 | 1)

### entityGlossary

```
id, field_name, canonical_value, usage_count
```

- `id` — Primary key (string, UUID v4)
- `field_name` — Non-unique index (string)
- `canonical_value` — Non-unique index (string)
- `usage_count` — Non-unique index (number)

## Version History

| Version | Changes |
|---------|---------|
| 1 | Initial schema: 3 tables (expenses, corrections, entityGlossary) |

## Constraints

- Primary keys are manually assigned UUID v4 strings (no auto-increment)
- No foreign key enforcement in IndexedDB — enforced at the service layer
- Blob fields (audio_blob, image_blob) are NOT indexed
- Table name `entityGlossary` uses camelCase (Dexie convention) — maps to `entity_glossary` in PostgreSQL
