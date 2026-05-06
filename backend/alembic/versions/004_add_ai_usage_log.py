"""Add ai_usage_log table for per-user token tracking

Revision ID: 004
Revises: 003
Create Date: 2026-03-28

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '004'
down_revision: Union[str, None] = '003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'ai_usage_log',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=True),
        sa.Column('model', sa.String(length=80), nullable=False),
        sa.Column('operation', sa.String(length=40), nullable=False),
        sa.Column('input_tokens', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('output_tokens', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_tokens', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('estimated_cost_usd', sa.Float(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_ai_usage_log_employee_id', 'ai_usage_log', ['employee_id'])
    op.create_index('ix_ai_usage_log_created_at', 'ai_usage_log', ['created_at'])


def downgrade() -> None:
    op.drop_index('ix_ai_usage_log_created_at', table_name='ai_usage_log')
    op.drop_index('ix_ai_usage_log_employee_id', table_name='ai_usage_log')
    op.drop_table('ai_usage_log')
