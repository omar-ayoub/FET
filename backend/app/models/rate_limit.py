from datetime import datetime

from sqlalchemy import Index, Integer, String, TIMESTAMP, text as sa_text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class RateLimitAttempt(Base):
    __tablename__ = "rate_limit_attempts"
    __table_args__ = (
        Index("ix_rate_limit_attempts_ip_attempted", "ip_address", "attempted_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ip_address: Mapped[str] = mapped_column(String(45), nullable=False)
    attempted_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=False, server_default=sa_text("now()")
    )
