"""Add email/password auth fields and WebAuthn support

Revision ID: 006
Revises: 005
Create Date: 2026-05-04

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = '006'
down_revision: Union[str, None] = '005'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # -- Modify employees table --
    op.alter_column('employees', 'pin_hash', existing_type=sa.String(255), nullable=True)

    op.add_column('employees', sa.Column(
        'email', sa.String(255), nullable=True
    ))
    op.add_column('employees', sa.Column(
        'password_hash', sa.String(255), nullable=True
    ))
    op.add_column('employees', sa.Column(
        'account_status', sa.String(20), nullable=False, server_default=sa.text("'active'")
    ))
    op.add_column('employees', sa.Column(
        'failed_login_count', sa.Integer(), nullable=False, server_default=sa.text('0')
    ))

    # Create partial unique index on email (only non-null values)
    op.create_index(
        'uq_employees_email_partial',
        'employees',
        ['email'],
        unique=True,
        postgresql_where=sa.text("email IS NOT NULL")
    )

    # -- Create auth_tokens table --
    op.create_table(
        'auth_tokens',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('token_hash', sa.String(64), nullable=False),
        sa.Column('token_type', sa.String(20), nullable=False),
        sa.Column('expires_at', sa.TIMESTAMP(timezone=True), nullable=False),
        sa.Column('used_at', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ondelete='CASCADE'),
        sa.UniqueConstraint('token_hash', name='uq_auth_tokens_hash'),
    )
    op.create_index('ix_auth_tokens_employee_id', 'auth_tokens', ['employee_id'])
    op.create_index('ix_auth_tokens_token_type', 'auth_tokens', ['token_type'])

    # -- Create webauthn_credentials table --
    op.create_table(
        'webauthn_credentials',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.Column('credential_id', sa.LargeBinary(), nullable=False),
        sa.Column('public_key', sa.LargeBinary(), nullable=False),
        sa.Column('sign_count', sa.Integer(), nullable=False),
        sa.Column('device_name', sa.String(100), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('last_used_at', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ondelete='CASCADE'),
        sa.UniqueConstraint('credential_id', name='uq_webauthn_credential_id'),
    )
    op.create_index('ix_webauthn_credentials_employee_id', 'webauthn_credentials', ['employee_id'])


def downgrade() -> None:
    # -- Drop webauthn_credentials table --
    op.drop_table('webauthn_credentials')

    # -- Drop auth_tokens table --
    op.drop_table('auth_tokens')

    # -- Restore employees table to previous state --
    op.drop_index('uq_employees_email_partial')
    op.drop_column('employees', 'failed_login_count')
    op.drop_column('employees', 'account_status')
    op.drop_column('employees', 'password_hash')
    op.drop_column('employees', 'email')
    op.alter_column('employees', 'pin_hash', existing_type=sa.String(255), nullable=False)
