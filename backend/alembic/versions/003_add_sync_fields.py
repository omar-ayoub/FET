"""Add sync fields to expenses and update status enum

Revision ID: 003
Revises: 002
Create Date: 2026-03-27

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ENUM as PG_ENUM


revision: str = '003'
down_revision: Union[str, None] = '002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add new enum values to expense_status_enum
    # PostgreSQL requires adding values one at a time in order
    op.execute("ALTER TYPE expense_status_enum ADD VALUE 'draft' BEFORE 'pending'")
    op.execute("ALTER TYPE expense_status_enum ADD VALUE 'pending_sync' BEFORE 'pending'")
    op.execute("ALTER TYPE expense_status_enum ADD VALUE 'synced' BEFORE 'pending'")
    op.execute("ALTER TYPE expense_status_enum ADD VALUE 'error' AFTER 'failed'")
    op.execute("ALTER TYPE expense_status_enum ADD VALUE 'permanently_failed' AFTER 'failed'")

    # Add retry tracking columns to expenses table
    op.add_column('expenses', sa.Column('retry_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('expenses', sa.Column('last_failed_at', sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column('expenses', sa.Column('failure_reason', sa.Text(), nullable=True))


def downgrade() -> None:
    # Remove retry tracking columns
    op.drop_column('expenses', 'failure_reason')
    op.drop_column('expenses', 'last_failed_at')
    op.drop_column('expenses', 'retry_count')

    # Note: PostgreSQL does not support removing enum values
    # This is a limitation of the database system
    # We cannot downgrade the enum type, only the columns can be reverted
