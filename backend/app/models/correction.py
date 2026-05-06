from datetime import datetime
import uuid

from sqlalchemy import ForeignKey, Index, Integer, String, Text, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Correction(Base):
    __tablename__ = "corrections"
    __table_args__ = (
        Index("ix_corrections_expense_device_uuid", "expense_device_uuid"),
        Index("ix_corrections_employee_id", "employee_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    expense_device_uuid: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("expenses.device_uuid", ondelete="CASCADE"),
        nullable=False,
    )
    field_name: Mapped[str] = mapped_column(String(50), nullable=False)
    ai_value: Mapped[str] = mapped_column(Text, nullable=False)
    human_value: Mapped[str] = mapped_column(Text, nullable=False)
    transcription_context: Mapped[str | None] = mapped_column(Text, nullable=True)
    employee_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now()
    )

    expense: Mapped["Expense"] = relationship("Expense", back_populates="corrections")
    employee: Mapped["Employee"] = relationship("Employee", back_populates="corrections")
