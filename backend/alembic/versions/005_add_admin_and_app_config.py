"""Add admin fields to employees, app_config and admin_audit_log tables

Revision ID: 005
Revises: 004
Create Date: 2026-03-29

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = '005'
down_revision: Union[str, None] = '004'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # -- Add admin columns to employees --
    op.add_column('employees', sa.Column(
        'is_admin', sa.Boolean(), nullable=False, server_default=sa.text('false')
    ))
    op.add_column('employees', sa.Column(
        'admin_password_hash', sa.String(255), nullable=True
    ))

    # -- Create app_config table --
    op.create_table(
        'app_config',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('config_key', sa.String(100), nullable=False),
        sa.Column('config_value', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(50), nullable=False),
        sa.Column('updated_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['updated_by'], ['employees.id'], ondelete='SET NULL'),
        sa.UniqueConstraint('config_key', name='uq_app_config_key'),
    )
    op.create_index('ix_app_config_category', 'app_config', ['category'])
    op.create_index('ix_app_config_config_key', 'app_config', ['config_key'])

    # -- Create admin_audit_log table --
    op.create_table(
        'admin_audit_log',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('admin_id', sa.Integer(), nullable=True),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('target_type', sa.String(50), nullable=False),
        sa.Column('target_id', sa.String(255), nullable=True),
        sa.Column('old_value', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('new_value', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('ip_address', sa.String(45), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['admin_id'], ['employees.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_admin_audit_log_admin_id', 'admin_audit_log', ['admin_id'])
    op.create_index('ix_admin_audit_log_created_at', 'admin_audit_log', ['created_at'])


def downgrade() -> None:
    op.drop_table('admin_audit_log')
    op.drop_table('app_config')
    op.drop_column('employees', 'admin_password_hash')
    op.drop_column('employees', 'is_admin')
