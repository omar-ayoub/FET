"""Add geolocation fields to expenses

Revision ID: 009
Revises: 008
Create Date: 2026-05-06
"""
from alembic import op
import sqlalchemy as sa

revision = '009'
down_revision = '008'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('expenses', sa.Column('latitude', sa.Float(), nullable=True))
    op.add_column('expenses', sa.Column('longitude', sa.Float(), nullable=True))
    op.add_column('expenses', sa.Column('location_accuracy', sa.Float(), nullable=True))
    op.add_column(
        'expenses',
        sa.Column('location_captured_at', sa.TIMESTAMP(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('expenses', 'location_captured_at')
    op.drop_column('expenses', 'location_accuracy')
    op.drop_column('expenses', 'longitude')
    op.drop_column('expenses', 'latitude')
