"""
Unit tests for model schema verification (SC-004).

Tests verify that SQLAlchemy models define the correct table structure,
column types, constraints, indexes, and relationships as specified
in the data model.
"""

import uuid
from datetime import datetime
from decimal import Decimal

import pytest
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.engine import Engine

from app.models.base import Base, TimestampMixin
from app.models.correction import Correction
from app.models.employee import Employee
from app.models.entity_glossary import EntityGlossary
from app.models.expense import Expense, ExpenseStatus


class TestEmployeeModel:
    """Test Employee model schema."""

    def test_employees_table_has_correct_name(self):
        """Verify the table name is 'employees'."""
        assert Employee.__tablename__ == "employees"

    async def test_employees_table_has_6_columns(self, test_engine):
        """Verify employees table has exactly 6 columns."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        columns = [col["name"] for col in inspector.get_columns("employees")]
        
        assert len(columns) == 6
        assert "id" in columns
        assert "pin_hash" in columns
        assert "name" in columns
        assert "is_active" in columns
        assert "created_at" in columns
        assert "updated_at" in columns

    def test_employee_column_types(self):
        """Verify employee columns have correct types."""
        mapper = inspect(Employee)
        
        id_col = mapper.columns["id"]
        assert id_col.primary_key is True
        assert id_col.autoincrement == "auto"
        
        pin_hash_col = mapper.columns["pin_hash"]
        assert pin_hash_col.type.length == 255
        assert pin_hash_col.nullable is False
        
        name_col = mapper.columns["name"]
        assert name_col.type.length == 100
        assert name_col.nullable is False
        
        is_active_col = mapper.columns["is_active"]
        assert is_active_col.nullable is False

    def test_employee_has_timestamp_mixin(self):
        """Verify Employee includes TimestampMixin columns."""
        mapper = inspect(Employee)
        
        assert "created_at" in mapper.columns
        assert "updated_at" in mapper.columns

    def test_employee_relationships(self):
        """Verify Employee has relationships to Expense and Correction."""
        mapper = inspect(Employee)
        
        assert "expenses" in mapper.relationships
        assert "corrections" in mapper.relationships


class TestExpenseModel:
    """Test Expense model schema."""

    def test_expenses_table_has_correct_name(self):
        """Verify the table name is 'expenses'."""
        assert Expense.__tablename__ == "expenses"

    async def test_expenses_table_has_15_columns(self, test_engine):
        """Verify expenses table has exactly 15 columns."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        columns = [col["name"] for col in inspector.get_columns("expenses")]
        
        assert len(columns) == 15
        expected_columns = [
            "id",
            "device_uuid",
            "employee_id",
            "amount",
            "currency",
            "vendor",
            "category",
            "project",
            "notes",
            "audio_path",
            "image_path",
            "raw_transcription",
            "status",
            "created_at",
            "updated_at",
        ]
        for col in expected_columns:
            assert col in columns

    def test_device_uuid_column(self):
        """Verify device_uuid is a non-nullable unique UUID column."""
        mapper = inspect(Expense)
        col = mapper.columns["device_uuid"]
        
        assert isinstance(col.type, PG_UUID)
        assert col.nullable is False
        assert col.unique is True

    def test_amount_column_is_numeric_10_2(self):
        """Verify amount column is NUMERIC(10, 2) and non-nullable (FR-010)."""
        mapper = inspect(Expense)
        col = mapper.columns["amount"]
        
        assert col.type.precision == 10
        assert col.type.scale == 2
        assert col.nullable is False

    async def test_expenses_has_7_indexes(self, test_engine):
        """Verify expenses table has all 7 indexes defined in data model (FR-005)."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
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

    async def test_employee_id_foreign_key(self, test_engine):
        """Verify employee_id has FK constraint to employees.id with ON DELETE RESTRICT."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        foreign_keys = inspector.get_foreign_keys("expenses")
        
        employee_fk = [
            fk for fk in foreign_keys
            if fk["constrained_columns"] == ["employee_id"]
        ][0]
        
        assert employee_fk["referred_table"] == "employees"
        assert employee_fk["referred_columns"] == ["id"]
        assert "ondelete" in employee_fk
        assert "RESTRICT" in str(employee_fk["ondelete"])

    def test_expense_relationships(self):
        """Verify Expense has relationships to Employee and Correction."""
        mapper = inspect(Expense)
        
        assert "employee" in mapper.relationships
        assert "corrections" in mapper.relationships


class TestExpenseStatusEnum:
    """Test ExpenseStatus enum."""

    def test_expense_status_enum_has_4_values(self):
        """Verify ExpenseStatus enum has exactly 4 values (FR-003)."""
        values = [status.value for status in ExpenseStatus]
        
        assert len(values) == 4
        assert "pending" in values
        assert "processing" in values
        assert "completed" in values
        assert "failed" in values

    def test_expense_status_default_is_pending(self):
        """Verify the default status is 'pending'."""
        mapper = inspect(Expense)
        col = mapper.columns["status"]
        
        assert col.default is not None
        assert "pending" in str(col.default)


class TestCorrectionModel:
    """Test Correction model schema."""

    def test_corrections_table_has_correct_name(self):
        """Verify the table name is 'corrections'."""
        assert Correction.__tablename__ == "corrections"

    async def test_corrections_table_has_8_columns(self, test_engine):
        """Verify corrections table has exactly 8 columns."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        columns = [col["name"] for col in inspector.get_columns("corrections")]
        
        assert len(columns) == 8
        expected_columns = [
            "id",
            "expense_device_uuid",
            "field_name",
            "ai_value",
            "human_value",
            "transcription_context",
            "employee_id",
            "created_at",
        ]
        for col in expected_columns:
            assert col in columns

    def test_corrections_has_no_updated_at(self):
        """Verify corrections table has created_at but not updated_at."""
        mapper = inspect(Correction)
        
        assert "created_at" in mapper.columns
        assert "updated_at" not in mapper.columns

    async def test_expense_device_uuid_foreign_key_cascade(self, test_engine):
        """Verify FK to expenses.device_uuid has ON DELETE CASCADE (FR-011)."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        foreign_keys = inspector.get_foreign_keys("corrections")
        
        expense_fk = [
            fk for fk in foreign_keys
            if fk["constrained_columns"] == ["expense_device_uuid"]
        ][0]
        
        assert expense_fk["referred_table"] == "expenses"
        assert expense_fk["referred_columns"] == ["device_uuid"]
        assert "ondelete" in expense_fk
        assert "CASCADE" in str(expense_fk["ondelete"])

    async def test_employee_id_foreign_key_restrict(self, test_engine):
        """Verify FK to employees.id has ON DELETE RESTRICT (FR-011)."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        foreign_keys = inspector.get_foreign_keys("corrections")
        
        employee_fk = [
            fk for fk in foreign_keys
            if fk["constrained_columns"] == ["employee_id"]
        ][0]
        
        assert employee_fk["referred_table"] == "employees"
        assert employee_fk["referred_columns"] == ["id"]
        assert "ondelete" in employee_fk
        assert "RESTRICT" in str(employee_fk["ondelete"])

    def test_corrections_relationships(self):
        """Verify Correction has relationships to Expense and Employee."""
        mapper = inspect(Correction)
        
        assert "expense" in mapper.relationships
        assert "employee" in mapper.relationships


class TestEntityGlossaryModel:
    """Test EntityGlossary model schema."""

    def test_entity_glossary_table_has_correct_name(self):
        """Verify the table name is 'entity_glossary'."""
        assert EntityGlossary.__tablename__ == "entity_glossary"

    async def test_entity_glossary_table_has_7_columns(self, test_engine):
        """Verify entity_glossary table has exactly 7 columns."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        columns = [col["name"] for col in inspector.get_columns("entity_glossary")]
        
        assert len(columns) == 7
        expected_columns = [
            "id",
            "field_name",
            "canonical_value",
            "aliases",
            "usage_count",
            "last_used_at",
            "is_active",
        ]
        for col in expected_columns:
            assert col in columns

    def test_entity_glossary_has_no_relationships(self):
        """Verify EntityGlossary has no FK relationships (standalone table)."""
        mapper = inspect(EntityGlossary)
        
        assert len(mapper.relationships) == 0

    async def test_entity_glossary_has_composite_unique_constraint(self, test_engine):
        """Verify composite UNIQUE index on (field_name, canonical_value)."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        indexes = inspector.get_indexes("entity_glossary")
        
        unique_indexes = [idx for idx in indexes if idx["unique"] is True]
        
        assert len(unique_indexes) >= 1
        assert any(
            set(idx["column_names"]) == {"field_name", "canonical_value"}
            for idx in unique_indexes
        )

    async def test_aliases_column_is_jsonb(self, test_engine):
        """Verify aliases column is JSONB type."""
        async with test_engine.connect() as conn:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                
        inspector = inspect(test_engine.sync_engine)
        columns = {col["name"]: col for col in inspector.get_columns("entity_glossary")}
        
        assert "aliases" in columns
        assert "JSONB" in str(columns["aliases"]["type"])


class TestTimestampMixin:
    """Test TimestampMixin provides correct timestamp columns."""

    def test_timestamp_mixin_has_created_at(self):
        """Verify TimestampMixin provides created_at column."""
        assert hasattr(Employee, "created_at")
        assert hasattr(Expense, "created_at")
        
        emp_mapper = inspect(Employee)
        exp_mapper = inspect(Expense)
        
        assert emp_mapper.columns["created_at"].nullable is False
        assert exp_mapper.columns["created_at"].nullable is False

    def test_timestamp_mixin_has_updated_at(self):
        """Verify TimestampMixin provides updated_at column."""
        assert hasattr(Employee, "updated_at")
        assert hasattr(Expense, "updated_at")
        
        emp_mapper = inspect(Employee)
        exp_mapper = inspect(Expense)
        
        assert emp_mapper.columns["updated_at"].nullable is False
        assert exp_mapper.columns["updated_at"].nullable is False

    def test_timestamp_mixin_not_in_corrections(self):
        """Verify Correction only has created_at, not updated_at."""
        corr_mapper = inspect(Correction)
        
        assert "created_at" in corr_mapper.columns
        assert "updated_at" not in corr_mapper.columns
