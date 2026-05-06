from decimal import Decimal
from enum import Enum as PyEnum
import uuid

from sqlalchemy import Enum, Float, ForeignKey, Index, Integer, Numeric, String, TIMESTAMP, Text, UniqueConstraint, text as sa_text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class ExpenseStatus(PyEnum):
    pending = "pending"
    processing = "processing"
    completed = "completed"
    failed = "failed"


class Expense(Base, TimestampMixin):
    __tablename__ = "expenses"
    __table_args__ = (
        UniqueConstraint("device_uuid", name="uq_expenses_device_uuid"),
        Index("ix_expenses_employee_id", "employee_id"),
        Index("ix_expenses_status", "status"),
        Index("ix_expenses_created_at", "created_at"),
        Index("ix_expenses_employee_id_status", "employee_id", "status"),
        Index("ix_expenses_employee_id_created_at", "employee_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    device_uuid: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), nullable=False
    )
    employee_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, server_default="EGP")
    vendor: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    project: Mapped[str | None] = mapped_column(String(100), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    raw_transcription: Mapped[str | None] = mapped_column(Text, nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_accuracy: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_captured_at: Mapped[object | None] = mapped_column(
        TIMESTAMP(timezone=True), nullable=True
    )
    status: Mapped[ExpenseStatus] = mapped_column(
        Enum(ExpenseStatus, name="expense_status_enum", create_constraint=True),
        nullable=False,
        server_default="pending",
    )

    employee: Mapped["Employee"] = relationship(
        "Employee", back_populates="expenses"
    )
    corrections: Mapped[list["Correction"]] = relationship(
        "Correction", back_populates="expense"
    )
