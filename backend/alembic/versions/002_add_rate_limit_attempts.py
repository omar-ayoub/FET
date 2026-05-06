"""Add rate_limit_attempts table for authentication brute-force protection

Revision ID: 002
Revises: 001
Create Date: 2026-03-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '002'
down_revision: Union[str, None] = '001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'rate_limit_attempts',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('ip_address', sa.String(length=45), nullable=False),
        sa.Column('attempted_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_rate_limit_attempts_ip_attempted', 'rate_limit_attempts', ['ip_address', 'attempted_at'])


def downgrade() -> None:
    op.drop_index('ix_rate_limit_attempts_ip_attempted', table_name='rate_limit_attempts')
    op.drop_table('rate_limit_attempts')
