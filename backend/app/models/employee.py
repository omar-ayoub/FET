from sqlalchemy import Boolean, Integer, String, text as sa_text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Employee(Base, TimestampMixin):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pin_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_text("true"))
    is_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_text("false"))
    admin_password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    account_status: Mapped[str] = mapped_column(String(20), nullable=False, server_default=sa_text("'active'"))
    failed_login_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=sa_text('0'))

    expenses: Mapped[list["Expense"]] = relationship(
        "Expense", back_populates="employee"
    )
    corrections: Mapped[list["Correction"]] = relationship(
        "Correction", back_populates="employee"
    )
    ai_usage_logs: Mapped[list["AIUsageLog"]] = relationship(
        "AIUsageLog", back_populates="employee"
    )
    auth_tokens: Mapped[list["AuthToken"]] = relationship(
        "AuthToken", back_populates="employee", cascade="all, delete-orphan"
    )
    webauthn_credentials: Mapped[list["WebAuthnCredential"]] = relationship(
        "WebAuthnCredential", back_populates="employee", cascade="all, delete-orphan"
    )
