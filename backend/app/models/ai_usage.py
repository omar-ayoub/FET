from datetime import datetime

from sqlalchemy import TIMESTAMP, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class AIUsageLog(Base):
    """Per-request token usage log for OpenAI API calls.

    One row is written for every call to the OpenAI API (transcription or
    extraction).  Retry calls are logged separately so totals are accurate.
    The admin panel will aggregate these rows per employee / date / model.
    """

    __tablename__ = "ai_usage_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # Which employee triggered this API call (null-safe: may be None if auth
    # context is unavailable, e.g., during tests or background tasks).
    employee_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("employees.id", ondelete="SET NULL"), nullable=True, index=True
    )

    # Model that was called (matches AIModel enum values in ai_pricing.py).
    model: Mapped[str] = mapped_column(String(80), nullable=False)

    # Human-readable operation label for admin dashboard grouping.
    # Values: "transcription", "extraction", "extraction_retry"
    operation: Mapped[str] = mapped_column(String(40), nullable=False)

    # Raw token counts as returned by OpenAI (never estimated).
    input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Cost computed at write time using ai_pricing.py rates (USD).
    # Stored so historical reports stay accurate if prices change later.
    estimated_cost_usd: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationship (optional — used by admin queries).
    employee: Mapped["Employee | None"] = relationship(  # type: ignore[name-defined]
        "Employee", back_populates="ai_usage_logs"
    )
