"""Repository for reading and writing AI usage log records."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai_pricing import AIModel, calculate_cost
from app.models.ai_usage import AIUsageLog

import structlog

logger = structlog.get_logger(__name__)


async def log_usage(
    db: AsyncSession,
    *,
    employee_id: int | None,
    model: AIModel,
    operation: str,
    input_tokens: int,
    output_tokens: int,
) -> AIUsageLog:
    """Write one AI usage record and flush (but do not commit) the session.

    The caller owns the transaction — this function never commits.
    If writing the log fails for any reason, the error is swallowed and
    logged so it never disrupts the primary AI response to the user.
    """
    total = input_tokens + output_tokens
    cost = calculate_cost(model, input_tokens, output_tokens)

    record = AIUsageLog(
        employee_id=employee_id,
        model=model.value,
        operation=operation,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        total_tokens=total,
        estimated_cost_usd=cost,
    )
    if db is None:
        return record

    try:
        db.add(record)
        await db.flush()
        logger.info(
            "ai_usage_logged",
            employee_id=employee_id,
            model=model.value,
            operation=operation,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=cost,
        )
    except Exception as exc:
        logger.warning("ai_usage_log_failed", error=str(exc), model=model.value, operation=operation)
        if db is not None:
            await db.rollback()

    return record


async def get_usage_by_employee(
    db: AsyncSession,
    employee_id: int,
    *,
    limit: int = 100,
) -> list[AIUsageLog]:
    """Return recent usage records for one employee (newest first)."""
    result = await db.execute(
        select(AIUsageLog)
        .where(AIUsageLog.employee_id == employee_id)
        .order_by(AIUsageLog.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


async def get_usage_summary(db: AsyncSession) -> list[dict]:
    """Aggregate total tokens and cost per employee per model.

    Returns a list of dicts suitable for admin dashboard display.
    """
    rows = await db.execute(
        select(
            AIUsageLog.employee_id,
            AIUsageLog.model,
            func.count(AIUsageLog.id).label("call_count"),
            func.sum(AIUsageLog.input_tokens).label("total_input_tokens"),
            func.sum(AIUsageLog.output_tokens).label("total_output_tokens"),
            func.sum(AIUsageLog.total_tokens).label("total_tokens"),
            func.sum(AIUsageLog.estimated_cost_usd).label("total_cost_usd"),
        )
        .group_by(AIUsageLog.employee_id, AIUsageLog.model)
        .order_by(func.sum(AIUsageLog.estimated_cost_usd).desc())
    )
    return [row._asdict() for row in rows]


async def get_usage_by_operation(db: AsyncSession) -> list[dict]:
    """Aggregate usage by operation type (transcription, extraction, etc.)."""
    rows = await db.execute(
        select(
            AIUsageLog.operation,
            func.count(AIUsageLog.id).label("call_count"),
            func.sum(AIUsageLog.input_tokens).label("total_input_tokens"),
            func.sum(AIUsageLog.output_tokens).label("total_output_tokens"),
            func.sum(AIUsageLog.total_tokens).label("total_tokens"),
            func.sum(AIUsageLog.estimated_cost_usd).label("total_cost_usd"),
        )
        .group_by(AIUsageLog.operation)
        .order_by(func.sum(AIUsageLog.estimated_cost_usd).desc())
    )
    return [row._asdict() for row in rows]


async def get_usage_timeseries(
    db: AsyncSession,
    *,
    granularity: str = "day",
    date_from: str | None = None,
    date_to: str | None = None,
) -> list[dict]:
    """Aggregate usage by time period.

    granularity: 'day', 'week', or 'month'
    """
    from sqlalchemy import cast, Date, text

    if granularity == "week":
        period_expr = func.date_trunc("week", AIUsageLog.created_at)
    elif granularity == "month":
        period_expr = func.date_trunc("month", AIUsageLog.created_at)
    else:
        period_expr = func.date_trunc("day", AIUsageLog.created_at)

    stmt = select(
        period_expr.label("period"),
        func.count(AIUsageLog.id).label("call_count"),
        func.sum(AIUsageLog.total_tokens).label("total_tokens"),
        func.sum(AIUsageLog.estimated_cost_usd).label("total_cost_usd"),
    ).group_by("period").order_by("period")

    if date_from:
        stmt = stmt.where(AIUsageLog.created_at >= date_from)
    if date_to:
        stmt = stmt.where(AIUsageLog.created_at <= date_to)

    rows = await db.execute(stmt)
    return [
        {
            "period": row.period.isoformat() if row.period else None,
            "call_count": row.call_count,
            "total_tokens": row.total_tokens,
            "total_cost_usd": float(row.total_cost_usd or 0),
        }
        for row in rows
    ]


async def get_usage_totals(db: AsyncSession) -> dict:
    """Grand totals across all usage."""
    result = await db.execute(
        select(
            func.count(AIUsageLog.id).label("total_calls"),
            func.coalesce(func.sum(AIUsageLog.input_tokens), 0).label("total_input_tokens"),
            func.coalesce(func.sum(AIUsageLog.output_tokens), 0).label("total_output_tokens"),
            func.coalesce(func.sum(AIUsageLog.total_tokens), 0).label("total_tokens"),
            func.coalesce(func.sum(AIUsageLog.estimated_cost_usd), 0.0).label("total_cost_usd"),
        )
    )
    row = result.one()
    return {
        "total_calls": row.total_calls,
        "total_input_tokens": row.total_input_tokens,
        "total_output_tokens": row.total_output_tokens,
        "total_tokens": row.total_tokens,
        "total_cost_usd": float(row.total_cost_usd),
    }
