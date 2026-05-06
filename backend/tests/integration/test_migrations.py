"""
Integration tests for Alembic migrations (SC-003, SC-008, FR-002, FR-011).

Tests verify migrations can be applied, rolled back, and re-applied safely.
Tests also verify constraints, indexes, and foreign key relationships.
"""

import asyncio
import os
import uuid
from decimal import Decimal
from pathlib import Path

import pytest
import pytest_asyncio
from alembic.config import Config
from alembic import command
from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import Base


ALEMBIC_SCRIPT_PATH = str(Path(__file__).parent.parent.parent / "alembic")
TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://test:test@localhost:5433/test_db"
)


def _make_alembic_cfg() -> Config:
    """Build an Alembic Config pointing at the test DB."""
    cfg = Config()
    cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
    return cfg


async def alembic_upgrade(revision: str = "head") -> None:
    """Run alembic upgrade in a thread (avoids nested asyncio.run() conflict)."""
    await asyncio.to_thread(command.upgrade, _make_alembic_cfg(), revision)


async def alembic_downgrade(revision: str = "base") -> None:
    """Run alembic downgrade in a thread."""
    await asyncio.to_thread(command.downgrade, _make_alembic_cfg(), revision)


@pytest_asyncio.fixture(scope="function")
async def clean_db_for_migrations(test_engine):
    """
    Ensure database is clean before each migration test.

    Drops all tables before running migration tests to ensure
    isolated test environment.
    """
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    # Also drop alembic_version table if it exists
    async with test_engine.begin() as conn:
        await conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    # Drop the enum type if it exists
    async with test_engine.begin() as conn:
        await conn.execute(text("DROP TYPE IF EXISTS expense_status_enum"))

    yield

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    async with test_engine.begin() as conn:
        await conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    async with test_engine.begin() as conn:
        await conn.execute(text("DROP TYPE IF EXISTS expense_status_enum"))


class TestMigrationLifecycle:
    """Test migration apply and rollback lifecycle (FR-002)."""

    async def test_upgrade_creates_all_4_tables(self, test_engine, clean_db_for_migrations):
        """
        Test alembic upgrade head creates all 5 tables on clean DB.

        Running `alembic upgrade head` against a clean database should
        create: employees, expenses, corrections, and entity_glossary tables.
        """
        await alembic_upgrade()

        def get_tables(sync_conn):
            return inspect(sync_conn).get_table_names()

        async with test_engine.connect() as conn:
            tables = await conn.run_sync(get_tables)

        assert "employees" in tables
        assert "expenses" in tables
        assert "corrections" in tables
        assert "entity_glossary" in tables
        assert "rate_limit_attempts" in tables
        assert "ai_usage_log" in tables
        assert "app_config" in tables
        assert "admin_audit_log" in tables
        app_tables = [t for t in tables if t != "alembic_version"]
        assert len(app_tables) == 11

    async def test_downbase_removes_all_tables_cleanly(self, test_engine, clean_db_for_migrations):
        """
        Test alembic downgrade base removes all tables and enum type cleanly.

        Running `alembic downgrade base` should drop all 5 tables and the
        expense_status_enum type in reverse dependency order.
        """
        await alembic_upgrade()
        await alembic_downgrade()

        def get_tables(sync_conn):
            return inspect(sync_conn).get_table_names()

        async with test_engine.connect() as conn:
            tables = await conn.run_sync(get_tables)

        app_tables = [t for t in tables if t != "alembic_version"]
        assert len(app_tables) == 0

    async def test_re_upgrade_after_downgrade_succeeds(self, test_engine, clean_db_for_migrations):
        """
        Test re-upgrade head after downgrade succeeds (migration chain idempotency).

        Running upgrade → downgrade → upgrade should succeed without errors,
        proving the migration chain is reversible and idempotent.
        """
        await alembic_upgrade()
        await alembic_downgrade()
        await alembic_upgrade()

        def get_tables(sync_conn):
            return inspect(sync_conn).get_table_names()

        async with test_engine.connect() as conn:
            tables = await conn.run_sync(get_tables)

        app_tables = [t for t in tables if t != "alembic_version"]
        assert len(app_tables) == 11


class TestIndexesAndConstraints:
    """Test indexes and constraints after migration (FR-005, SC-008)."""

    async def test_all_expenses_indexes_exist(self, test_engine, clean_db_for_migrations):
        """
        Test all 6 indexes exist on expenses table after migration.

        Includes: device_uuid (unique), employee_id, status, created_at,
        and composite indexes on (employee_id, status) and (employee_id, created_at).
        """
        await alembic_upgrade()

        def get_indexes(sync_conn):
            return inspect(sync_conn).get_indexes("expenses")

        async with test_engine.connect() as conn:
            indexes = await conn.run_sync(get_indexes)

        assert len(indexes) == 6

        index_names = {idx["name"] for idx in indexes}

        assert "uq_expenses_device_uuid" in index_names
        assert "ix_expenses_employee_id" in index_names
        assert "ix_expenses_status" in index_names
        assert "ix_expenses_created_at" in index_names
        assert "ix_expenses_employee_id_status" in index_names
        assert "ix_expenses_employee_id_created_at" in index_names

    async def test_device_uuid_unique_constraint(self, test_engine, db_session):
        """
        Test duplicate device_uuid is rejected by unique constraint (SC-008).

        Attempting to insert two expenses with the same device_uuid should
        raise a database constraint violation error.
        """
        await alembic_upgrade()

        device_uuid = uuid.uuid4()

        await db_session.execute(
            text("INSERT INTO employees (pin_hash, name) VALUES (:pin, :name)"),
            {"pin": "hash123", "name": "Test Employee"}
        )
        await db_session.commit()

        await db_session.execute(
            text("""
                INSERT INTO expenses (device_uuid, employee_id, amount, currency, status)
                VALUES (:uuid, 1, :amount, 'EGP', 'pending')
            """),
            {"uuid": str(device_uuid), "amount": Decimal("100.00")}
        )
        await db_session.commit()

        try:
            await db_session.execute(
                text("""
                    INSERT INTO expenses (device_uuid, employee_id, amount, currency, status)
                    VALUES (:uuid, 1, :amount, 'EGP', 'pending')
                """),
                {"uuid": str(device_uuid), "amount": Decimal("200.00")}
            )
            await db_session.commit()
        except Exception as exc_info:
            assert "unique" in str(exc_info).lower() or "duplicate" in str(exc_info).lower()
        else:
            pytest.fail("Expected unique constraint violation but none was raised")

    async def test_entity_glossary_composite_unique(self, test_engine, db_session):
        """
        Test composite UNIQUE on (field_name, canonical_value) works.

        Attempting to insert two entity glossary entries with the same
        field_name and canonical_value should raise a constraint violation.
        """
        await alembic_upgrade()

        await db_session.execute(
            text("""
                INSERT INTO entity_glossary (field_name, canonical_value, aliases, usage_count, is_active)
                VALUES (:field, :value, '[]', 0, true)
            """),
            {"field": "vendor", "value": "Carrefour Maadi"}
        )
        await db_session.commit()

        try:
            await db_session.execute(
                text("""
                    INSERT INTO entity_glossary (field_name, canonical_value, aliases, usage_count, is_active)
                    VALUES (:field, :value, '[]', 0, true)
                """),
                {"field": "vendor", "value": "Carrefour Maadi"}
            )
            await db_session.commit()
        except Exception as exc_info:
            assert "unique" in str(exc_info).lower() or "duplicate" in str(exc_info).lower()
        else:
            pytest.fail("Expected unique constraint violation but none was raised")


class TestForeignKeyConstraints:
    """Test foreign key constraints (FR-011)."""

    async def test_employee_delete_restricted_with_expenses(self, test_engine, db_session):
        """
        Test FK to employees.id has ON DELETE RESTRICT (FR-011).

        Attempting to delete an employee who has expenses should fail
        with a foreign key constraint violation.
        """
        await alembic_upgrade()

        await db_session.execute(
            text("INSERT INTO employees (pin_hash, name) VALUES (:pin, :name)"),
            {"pin": "hash123", "name": "Test Employee"}
        )
        await db_session.commit()

        await db_session.execute(
            text("""
                INSERT INTO expenses (device_uuid, employee_id, amount, currency, status)
                VALUES (:uuid, 1, :amount, 'EGP', 'pending')
            """),
            {"uuid": str(uuid.uuid4()), "amount": Decimal("100.00")}
        )
        await db_session.commit()

        try:
            await db_session.execute(text("DELETE FROM employees WHERE id = 1"))
            await db_session.commit()
        except Exception as exc_info:
            assert "foreign key" in str(exc_info).lower() or "restrict" in str(exc_info).lower()
        else:
            pytest.fail("Expected foreign key constraint violation but none was raised")

    async def test_expense_delete_cascades_corrections(self, test_engine, db_session):
        """
        Test FK to expenses.device_uuid has ON DELETE CASCADE (FR-011).

        Deleting an expense should automatically delete all corrections
        associated with that expense.
        """
        await alembic_upgrade()

        device_uuid = uuid.uuid4()

        await db_session.execute(
            text("INSERT INTO employees (pin_hash, name) VALUES (:pin, :name)"),
            {"pin": "hash123", "name": "Test Employee"}
        )
        await db_session.commit()

        await db_session.execute(
            text("""
                INSERT INTO expenses (device_uuid, employee_id, amount, currency, status)
                VALUES (:uuid, 1, :amount, 'EGP', 'pending')
            """),
            {"uuid": str(device_uuid), "amount": Decimal("100.00")}
        )
        await db_session.commit()

        await db_session.execute(
            text("""
                INSERT INTO corrections
                (expense_device_uuid, field_name, ai_value, human_value, employee_id)
                VALUES (:uuid, 'vendor', 'Carrefour', 'Carrefour Maadi', 1)
            """),
            {"uuid": str(device_uuid)}
        )
        await db_session.execute(
            text("""
                INSERT INTO corrections
                (expense_device_uuid, field_name, ai_value, human_value, employee_id)
                VALUES (:uuid, 'category', 'Food', 'Groceries', 1)
            """),
            {"uuid": str(device_uuid)}
        )
        await db_session.commit()

        result = await db_session.execute(text("SELECT COUNT(*) FROM corrections"))
        count_before = result.scalar()
        assert count_before == 2

        await db_session.execute(text("DELETE FROM expenses WHERE device_uuid = :uuid"), {"uuid": str(device_uuid)})
        await db_session.commit()

        result = await db_session.execute(text("SELECT COUNT(*) FROM corrections"))
        count_after = result.scalar()
        assert count_after == 0


class TestExpenseStatusEnum:
    """Test expense_status_enum PostgreSQL type."""

    async def test_expense_status_enum_created(self, test_engine, clean_db_for_migrations):
        """
        Test expense_status_enum PostgreSQL ENUM type is created.

        The migration should create a PostgreSQL ENUM type with the
        4 valid status values.
        """
        await alembic_upgrade()

        def get_enum_values(sync_conn):
            result = sync_conn.execute(
                text("SELECT enumlabel FROM pg_enum WHERE enumtypid = 'expense_status_enum'::regtype")
            )
            return [row[0] for row in result.fetchall()]

        async with test_engine.connect() as conn:
            enum_values = await conn.run_sync(get_enum_values)

        assert len(enum_values) == 9
        assert "pending" in enum_values
        assert "processing" in enum_values
        assert "completed" in enum_values
        assert "failed" in enum_values
        assert "draft" in enum_values
        assert "pending_sync" in enum_values
        assert "synced" in enum_values
        assert "error" in enum_values
        assert "permanently_failed" in enum_values

    async def test_expense_status_enum_dropped_on_downgrade(self, test_engine, clean_db_for_migrations):
        """
        Test expense_status_enum is dropped on downgrade.

        Running `alembic downgrade base` should remove the expense_status_enum
        PostgreSQL type.
        """
        await alembic_upgrade()
        await alembic_downgrade()

        def get_enum_count(sync_conn):
            result = sync_conn.execute(
                text("SELECT COUNT(*) FROM pg_type WHERE typname = 'expense_status_enum'")
            )
            return result.scalar()

        async with test_engine.connect() as conn:
            enum_count = await conn.run_sync(get_enum_count)

        assert enum_count == 0
