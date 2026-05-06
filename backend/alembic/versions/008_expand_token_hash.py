"""Expand auth_tokens.token_hash from VARCHAR(64) to VARCHAR(128) for WebAuthn challenges

Revision ID: 008
Revises: 007
Create Date: 2026-05-06
"""
from alembic import op
import sqlalchemy as sa

revision = '008'
down_revision = '007'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        'auth_tokens',
        'token_hash',
        type_=sa.String(128),
        existing_nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        'auth_tokens',
        'token_hash',
        type_=sa.String(64),
        existing_nullable=False,
    )
