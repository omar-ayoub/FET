"""Admin AI usage analytics endpoints."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.repositories.usage_repo import (
    get_usage_by_operation,
    get_usage_summary,
    get_usage_timeseries,
    get_usage_totals,
)
from app.schemas.admin_usage import (
    UsageByOperationItem,
    UsageByOperationResponse,
    UsageSummaryItem,
    UsageSummaryResponse,
    UsageTimeseriesPoint,
    UsageTimeseriesResponse,
    UsageTotalsResponse,
)

router = APIRouter(prefix="/usage", tags=["admin-usage"])


@router.get("/summary", response_model=UsageSummaryResponse)
async def usage_summary(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Aggregate usage by employee and model."""
    # Fetch employee names for the summary
    from sqlalchemy import select
    from app.models.employee import Employee as Emp

    rows = await get_usage_summary(session)

    # Build employee name lookup
    emp_ids = {r["employee_id"] for r in rows if r["employee_id"]}
    name_map: dict[int, str] = {}
    if emp_ids:
        emp_result = await session.execute(
            select(Emp.id, Emp.name).where(Emp.id.in_(emp_ids))
        )
        name_map = {r.id: r.name for r in emp_result}

    items = [
        UsageSummaryItem(
            employee_id=r["employee_id"],
            employee_name=name_map.get(r["employee_id"]),
            model=r["model"],
            call_count=r["call_count"],
            total_input_tokens=r["total_input_tokens"],
            total_output_tokens=r["total_output_tokens"],
            total_tokens=r["total_tokens"],
            total_cost_usd=float(r["total_cost_usd"] or 0),
        )
        for r in rows
    ]

    return UsageSummaryResponse(summary=items)


@router.get("/by-operation", response_model=UsageByOperationResponse)
async def usage_by_operation(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Aggregate usage by operation type."""
    rows = await get_usage_by_operation(session)
    items = [
        UsageByOperationItem(
            operation=r["operation"],
            call_count=r["call_count"],
            total_input_tokens=r["total_input_tokens"],
            total_output_tokens=r["total_output_tokens"],
            total_tokens=r["total_tokens"],
            total_cost_usd=float(r["total_cost_usd"] or 0),
        )
        for r in rows
    ]
    return UsageByOperationResponse(operations=items)


@router.get("/timeseries", response_model=UsageTimeseriesResponse)
async def usage_timeseries(
    granularity: str = Query("day", pattern="^(day|week|month)$"),
    date_from: str | None = None,
    date_to: str | None = None,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Time-series cost/token data."""
    rows = await get_usage_timeseries(
        session, granularity=granularity, date_from=date_from, date_to=date_to
    )
    items = [
        UsageTimeseriesPoint(
            period=r["period"],
            call_count=r["call_count"],
            total_tokens=r["total_tokens"],
            total_cost_usd=r["total_cost_usd"],
        )
        for r in rows
    ]
    return UsageTimeseriesResponse(granularity=granularity, data=items)


@router.get("/totals", response_model=UsageTotalsResponse)
async def usage_totals(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Grand totals across all usage."""
    data = await get_usage_totals(session)
    return UsageTotalsResponse(**data)
