"""Initial schema: employees, expenses, corrections, entity_glossary tables

Revision ID: 001
Revises: 
Create Date: 2026-03-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM as PG_ENUM, JSONB


revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE TYPE expense_status_enum AS ENUM ('pending', 'processing', 'completed', 'failed')")
    expense_status_enum = PG_ENUM('pending', 'processing', 'completed', 'failed', name='expense_status_enum', create_type=False)

    op.create_table(
        'employees',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('pin_hash', sa.String(length=255), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), onupdate=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_table(
        'expenses',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('device_uuid', sa.UUID(), nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('amount', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False, server_default='EGP'),
        sa.Column('vendor', sa.String(length=255), nullable=True),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('project', sa.String(length=100), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('audio_path', sa.String(length=500), nullable=True),
        sa.Column('image_path', sa.String(length=500), nullable=True),
        sa.Column('raw_transcription', sa.Text(), nullable=True),
        sa.Column('status', expense_status_enum, nullable=False, server_default='pending'),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), onupdate=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], name='fk_expenses_employee', ondelete='RESTRICT'),
        sa.UniqueConstraint('device_uuid', name='uq_expenses_device_uuid'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_expenses_employee_id'), 'expenses', ['employee_id'])
    op.create_index(op.f('ix_expenses_status'), 'expenses', ['status'])
    op.create_index(op.f('ix_expenses_created_at'), 'expenses', ['created_at'])
    op.create_index('ix_expenses_employee_id_status', 'expenses', ['employee_id', 'status'])
    op.create_index('ix_expenses_employee_id_created_at', 'expenses', ['employee_id', 'created_at'])

    op.create_table(
        'corrections',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('expense_device_uuid', sa.UUID(), nullable=False),
        sa.Column('field_name', sa.String(length=50), nullable=False),
        sa.Column('ai_value', sa.Text(), nullable=False),
        sa.Column('human_value', sa.Text(), nullable=False),
        sa.Column('transcription_context', sa.Text(), nullable=True),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['expense_device_uuid'], ['expenses.device_uuid'], name='fk_corrections_expense', ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], name='fk_corrections_employee', ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_corrections_expense_device_uuid'), 'corrections', ['expense_device_uuid'])
    op.create_index(op.f('ix_corrections_employee_id'), 'corrections', ['employee_id'])

    op.create_table(
        'entity_glossary',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('field_name', sa.String(length=50), nullable=False),
        sa.Column('canonical_value', sa.String(length=255), nullable=False),
        sa.Column('aliases', JSONB(), nullable=False, server_default='[]'),
        sa.Column('usage_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('last_used_at', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.UniqueConstraint('field_name', 'canonical_value', name='uq_entity_glossary_field_canonical'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_entity_glossary_field_name'), 'entity_glossary', ['field_name'])


def downgrade() -> None:
    op.drop_index(op.f('ix_entity_glossary_field_name'), table_name='entity_glossary')
    op.drop_table('entity_glossary')
    
    op.drop_index(op.f('ix_corrections_employee_id'), table_name='corrections')
    op.drop_index(op.f('ix_corrections_expense_device_uuid'), table_name='corrections')
    op.drop_table('corrections')
    
    op.drop_index('ix_expenses_employee_id_created_at', table_name='expenses')
    op.drop_index('ix_expenses_employee_id_status', table_name='expenses')
    op.drop_index(op.f('ix_expenses_created_at'), table_name='expenses')
    op.drop_index(op.f('ix_expenses_status'), table_name='expenses')
    op.drop_index(op.f('ix_expenses_employee_id'), table_name='expenses')
    op.drop_table('expenses')
    
    op.drop_table('employees')
    
    op.execute("DROP TYPE expense_status_enum")
