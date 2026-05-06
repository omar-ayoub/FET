"""Add integration_api_keys table and read-only role

Revision ID: 007
Revises: 006
Create Date: 2026-05-05

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "007"
down_revision: Union[str, None] = "006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "integration_api_keys",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("label", sa.String(100), nullable=False),
        sa.Column("key_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("key_prefix", sa.String(8), nullable=False),
        sa.Column(
            "created_by", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False
        ),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("expires_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column(
            "request_count",
            sa.BigInteger(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.create_index(
        "ix_integration_api_keys_key_hash",
        "integration_api_keys",
        ["key_hash"],
        unique=True,
    )
    op.create_index(
        "ix_integration_api_keys_created_by", "integration_api_keys", ["created_by"]
    )

    op.execute("""
        DO $$ BEGIN
            CREATE ROLE pillars_integration_ro NOLOGIN;
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
    """)
    op.execute(
        "GRANT SELECT ON expenses, employees, corrections, ai_usage_log TO pillars_integration_ro"
    )


def downgrade() -> None:
    op.execute("""
        DO $$ BEGIN
            REVOKE SELECT ON expenses, employees, corrections, ai_usage_log FROM pillars_integration_ro;
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            DROP ROLE IF EXISTS pillars_integration_ro;
        EXCEPTION WHEN dependent_objects_still_exist THEN NULL;
        END $$;
    """)
    op.drop_index("ix_integration_api_keys_created_by")
    op.drop_index("ix_integration_api_keys_key_hash")
    op.drop_table("integration_api_keys")
