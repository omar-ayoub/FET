# Contract: Migration Conventions

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25
**Status**: Active
**Consumers**: All developers, CI/CD pipeline

---

## Overview

Database schema changes are managed exclusively through Alembic migrations. No manual DDL is permitted in production or staging environments.

---

## Migration File Conventions

### Naming

```
{revision_number}_{description}.py
```

- `revision_number`: Sequential 3-digit number (e.g., `001`, `002`, `003`)
- `description`: Snake_case summary of the change (e.g., `initial_schema`, `add_audio_mime_type`)

### Structure

Every migration file MUST contain both `upgrade()` and `downgrade()` functions:

```python
def upgrade() -> None:
    """Apply the migration."""
    ...

def downgrade() -> None:
    """Revert the migration."""
    ...
```

### Rules

1. **Every migration must be reversible** — `downgrade()` must undo everything `upgrade()` does
2. **One logical change per migration** — don't mix unrelated schema changes
3. **Data migrations separate from schema migrations** — schema changes and data backfills should be in separate migration files
4. **No hardcoded database URLs** — migration environment reads from the same config as the application. The `alembic/env.py` sets the URL from `settings.database_url` **only if not already configured**, allowing tests to inject `TEST_DATABASE_URL` without it being overridden.
5. **Test both directions** — CI must run `upgrade head` then `downgrade base` then `upgrade head` to verify reversibility

---

## Commands

| Action | Command |
|--------|---------|
| Apply all migrations | `alembic upgrade head` |
| Rollback one step | `alembic downgrade -1` |
| Rollback to base | `alembic downgrade base` |
| Auto-generate migration | `alembic revision --autogenerate -m "description"` |
| Show current revision | `alembic current` |
| Show migration history | `alembic history` |

---

## Initial Migration (Module 2)

The first migration (`001_initial_schema.py`) creates:
- Custom ENUM type: `expense_status_enum` — created via `op.execute("CREATE TYPE ...")` **before** `op.create_table`, with `PG_ENUM(..., create_type=False)` used in the column definition to prevent SQLAlchemy from auto-creating it a second time
- Table: `employees` (6 columns)
- Table: `expenses` (15 columns + 6 indexes)
- Table: `corrections` (8 columns + 2 indexes)
- Table: `entity_glossary` (7 columns + 2 indexes)

All 4 tables are in a single migration because they form a cohesive initial schema with foreign key dependencies.

**Downgrade**: Drops all 4 tables in reverse dependency order, then `DROP TYPE expense_status_enum`.

---

## CI Integration

The CI pipeline must:
1. Start a clean PostgreSQL container
2. Run `alembic upgrade head` — verify all migrations apply cleanly
3. Run `alembic downgrade base` — verify all rollbacks work
4. Run `alembic upgrade head` — verify re-apply works (idempotency of the migration chain)
5. Run model schema verification tests against the migrated database
