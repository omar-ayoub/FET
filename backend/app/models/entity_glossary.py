from datetime import datetime

from sqlalchemy import Boolean, Index, Integer, String, TIMESTAMP, UniqueConstraint, text as sa_text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class EntityGlossary(Base):
    __tablename__ = "entity_glossary"
    __table_args__ = (
        UniqueConstraint("field_name", "canonical_value", name="uq_entity_glossary_field_canonical"),
        Index("ix_entity_glossary_field_name", "field_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    field_name: Mapped[str] = mapped_column(String(50), nullable=False)
    canonical_value: Mapped[str] = mapped_column(String(255), nullable=False)
    aliases: Mapped[list] = mapped_column(JSONB, nullable=False, server_default=sa_text("'[]'"))
    usage_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=sa_text("0"))
    last_used_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_text("true"))
