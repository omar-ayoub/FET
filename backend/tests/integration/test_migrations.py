"""
Integration tests for Alembic migrations (SC-003, SC-008, FR-002, FR-011).

Tests verify migrations can be applied, rolled back, and re-applied safely.
Tests also verify constraints, indexes, and foreign key relationships.
"""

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


@pytest_asyncio.fixture(scope="function")
async def clean_db_for_migrations(test_engine):
    """
    Ensure database is clean before each migration test.
    
    Drops all tables before running migration tests to ensure
    isolated test environment.
    """
    async with test_engine.begin() as conn:
        await conn.run_sync(lambda: Base.metadata.drop_all(conn))


ALEMBIC_SCRIPT_PATH = str(Path(__file__).parent.parent.parent / "alembic")
TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://test:test@localhost:5433/test_db"
)


class TestMigrationLifecycle:
    """Test migration apply and rollback lifecycle (FR-002)."""

    async def test_upgrade_creates_all_4_tables(self, test_engine, clean_db_for_migrations):
        """
        Test alembic upgrade head creates all 4 tables on clean DB.
        
        Running `alembic upgrade head` against a clean database should
        create: employees, expenses, corrections, and entity_glossary tables.
        """
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        
        command.upgrade(alembic_cfg, "head")
        
        inspector = inspect(test_engine.sync_engine)
        tables = inspector.get_table_names()
        
        assert "employees" in tables
        assert "expenses" in tables
        assert "corrections" in tables
        assert "entity_glossary" in tables
        assert len(tables) == 4

    async def test_downbase_removes_all_tables_cleanly(self, test_engine, clean_db_for_migrations):
        """
        Test alembic downgrade base removes all tables and enum type cleanly.
        
        Running `alembic downgrade base` should drop all 4 tables and the
        expense_status_enum type in reverse dependency order.
        """
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        
        command.downgrade(alembic_cfg, "base")
        
        inspector = inspect(test_engine.sync_engine)
        tables = inspector.get_table_names()
        
        assert len(tables) == 0

    async def test_re_upgrade_after_downgrade_succeeds(self, test_engine, clean_db_for_migrations):
        """
        Test re-upgrade head after downgrade succeeds (migration chain idempotency).
        
        Running upgrade → downgrade → upgrade should succeed without errors,
        proving the migration chain is reversible and idempotent.
        """
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        
        command.upgrade(alembic_cfg, "head")
        command.downgrade(alembic_cfg, "base")
        
        command.upgrade(alembic_cfg, "head")
        
        inspector = inspect(test_engine.sync_engine)
        tables = inspector.get_table_names()
        
        assert len(tables) == 4


class TestIndexesAndConstraints:
    """Test indexes and constraints after migration (FR-005, SC-008)."""

    async def test_all_expenses_indexes_exist(self, test_engine, clean_db_for_migrations):
        """
        Test all 7 indexes exist on expenses table after migration.
        
        Includes: device_uuid (unique), employee_id, status, created_at,
        and composite indexes on (employee_id, status) and (employee_id, created_at).
        """
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
        inspector = inspect(test_engine.sync_engine)
        indexes = inspector.get_indexes("expenses")
        
        assert len(indexes) == 7
        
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
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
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
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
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
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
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
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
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
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        
        inspector = inspect(test_engine.sync_engine)
        
        result = test_engine.sync_engine.execute(
            text("SELECT enumlabel FROM pg_enum WHERE enumtypid = 'expense_status_enum'::regtype")
        )
        enum_values = [row[0] for row in result.fetchall()]
        
        assert len(enum_values) == 4
        assert "pending" in enum_values
        assert "processing" in enum_values
        assert "completed" in enum_values
        assert "failed" in enum_values

    async def test_expense_status_enum_dropped_on_downgrade(self, test_engine, clean_db_for_migrations):
        """
        Test expense_status_enum is dropped on downgrade.
        
        Running `alembic downgrade base` should remove the expense_status_enum
        PostgreSQL type.
        """
        alembic_cfg = Config()
        alembic_cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
        alembic_cfg.set_main_option("script_location", ALEMBIC_SCRIPT_PATH)
        command.upgrade(alembic_cfg, "head")
        command.downgrade(alembic_cfg, "base")
        
        result = test_engine.sync_engine.execute(
            text("SELECT COUNT(*) FROM pg_type WHERE typname = 'expense_status_enum'")
        )
        enum_count = result.scalar()
        
        assert enum_count == 0
