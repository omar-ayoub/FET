"""Admin corrections review endpoints."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.correction import Correction
from app.models.employee import Employee
from app.schemas.admin_corrections import (
    CorrectionListItem,
    CorrectionListResponse,
    CorrectionPattern,
    CorrectionPatternsResponse,
)

router = APIRouter(prefix="/corrections", tags=["admin-corrections"])


@router.get("", response_model=CorrectionListResponse)
async def list_corrections(
    field_name: str | None = None,
    employee_id: int | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """List corrections with optional filters."""
    base = select(Correction, Employee.name.label("employee_name")).outerjoin(
        Employee, Correction.employee_id == Employee.id
    )
    count_base = select(func.count(Correction.id))

    if field_name:
        base = base.where(Correction.field_name == field_name)
        count_base = count_base.where(Correction.field_name == field_name)
    if employee_id:
        base = base.where(Correction.employee_id == employee_id)
        count_base = count_base.where(Correction.employee_id == employee_id)

    total_result = await session.execute(count_base)
    total = total_result.scalar() or 0

    stmt = base.order_by(Correction.created_at.desc()).offset(
        (page - 1) * size
    ).limit(size)
    result = await session.execute(stmt)
    rows = result.all()

    items = [
        CorrectionListItem(
            id=row[0].id,
            expense_device_uuid=str(row[0].expense_device_uuid),
            field_name=row[0].field_name,
            ai_value=row[0].ai_value,
            human_value=row[0].human_value,
            employee_id=row[0].employee_id,
            employee_name=row[1],
            created_at=row[0].created_at,
        )
        for row in rows
    ]

    return CorrectionListResponse(corrections=items, total=total, page=page, size=size)


@router.get("/patterns", response_model=CorrectionPatternsResponse)
async def correction_patterns(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Top AI->human correction patterns, grouped by frequency."""
    stmt = (
        select(
            Correction.field_name,
            Correction.ai_value,
            Correction.human_value,
            func.count(Correction.id).label("frequency"),
        )
        .group_by(
            Correction.field_name,
            Correction.ai_value,
            Correction.human_value,
        )
        .order_by(func.count(Correction.id).desc())
        .limit(50)
    )

    result = await session.execute(stmt)
    patterns = [
        CorrectionPattern(
            field_name=row.field_name,
            ai_value=row.ai_value or "",
            human_value=row.human_value or "",
            frequency=row.frequency,
        )
        for row in result
    ]

    return CorrectionPatternsResponse(patterns=patterns)
