"""Admin expense management endpoints."""
import os

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.correction import Correction
from app.models.employee import Employee
from app.models.expense import Expense
from app.schemas.admin_expense import (
    AdminExpenseDetail,
    AdminExpenseListItem,
    AdminExpenseListResponse,
    CorrectionDetail,
    ExpenseStatsResponse,
    ExpenseStatusUpdate,
)
from app.services.admin_audit_service import log_action

router = APIRouter(prefix="/expenses", tags=["admin-expenses"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("", response_model=AdminExpenseListResponse)
async def list_expenses(
    status: str | None = None,
    employee_id: int | None = None,
    category: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """List expenses with filters and pagination."""
    base = select(Expense, Employee.name.label("employee_name")).outerjoin(
        Employee, Expense.employee_id == Employee.id
    )
    count_base = select(func.count(Expense.id))

    # Apply filters
    if status:
        base = base.where(Expense.status == status)
        count_base = count_base.where(Expense.status == status)
    if employee_id:
        base = base.where(Expense.employee_id == employee_id)
        count_base = count_base.where(Expense.employee_id == employee_id)
    if category:
        base = base.where(Expense.category == category)
        count_base = count_base.where(Expense.category == category)
    if date_from:
        base = base.where(Expense.created_at >= date_from)
        count_base = count_base.where(Expense.created_at >= date_from)
    if date_to:
        base = base.where(Expense.created_at <= date_to)
        count_base = count_base.where(Expense.created_at <= date_to)
    if search:
        search_filter = Expense.vendor.ilike(
            f"%{search}%"
        ) | Expense.raw_transcription.ilike(f"%{search}%")
        base = base.where(search_filter)
        count_base = count_base.where(search_filter)

    total_result = await session.execute(count_base)
    total = total_result.scalar() or 0

    stmt = (
        base.order_by(Expense.created_at.desc()).offset((page - 1) * size).limit(size)
    )
    result = await session.execute(stmt)
    rows = result.all()

    items = [
        AdminExpenseListItem(
            id=row[0].id,
            device_uuid=str(row[0].device_uuid),
            employee_id=row[0].employee_id,
            employee_name=row[1],
            amount=float(row[0].amount) if row[0].amount else None,
            currency=row[0].currency or "EGP",
            vendor=row[0].vendor,
            category=row[0].category,
            project=row[0].project,
            status=row[0].status.value
            if hasattr(row[0].status, "value")
            else str(row[0].status),
            raw_transcription=row[0].raw_transcription,
            created_at=row[0].created_at,
        )
        for row in rows
    ]

    return AdminExpenseListResponse(expenses=items, total=total, page=page, size=size)


@router.get("/stats", response_model=ExpenseStatsResponse)
async def expense_stats(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get expense summary statistics."""
    total_stmt = select(func.count(Expense.id))
    total_result = await session.execute(total_stmt)
    total_count = total_result.scalar() or 0

    status_stmt = select(Expense.status, func.count(Expense.id)).group_by(
        Expense.status
    )
    status_result = await session.execute(status_stmt)
    by_status = {
        (row[0].value if hasattr(row[0], "value") else str(row[0])): row[1]
        for row in status_result
    }

    amount_stmt = select(func.coalesce(func.sum(Expense.amount), 0.0))
    amount_result = await session.execute(amount_stmt)
    total_amount = float(amount_result.scalar() or 0)

    return ExpenseStatsResponse(
        total_count=total_count,
        by_status=by_status,
        total_amount=total_amount,
    )


@router.get("/{expense_id}", response_model=AdminExpenseDetail)
async def get_expense_detail(
    expense_id: int,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get full expense detail with corrections."""
    stmt = (
        select(Expense, Employee.name.label("employee_name"))
        .outerjoin(Employee, Expense.employee_id == Employee.id)
        .where(Expense.id == expense_id)
    )

    result = await session.execute(stmt)
    row = result.one_or_none()

    if not row:
        raise HTTPException(status_code=404, detail="Expense not found")

    expense = row[0]
    employee_name = row[1]

    # Fetch corrections
    corr_stmt = (
        select(Correction)
        .where(Correction.expense_device_uuid == expense.device_uuid)
        .order_by(Correction.created_at.desc())
    )
    corr_result = await session.execute(corr_stmt)
    corrections = [
        CorrectionDetail(
            field_name=c.field_name,
            ai_value=c.ai_value,
            human_value=c.human_value,
            created_at=c.created_at,
        )
        for c in corr_result.scalars()
    ]

    return AdminExpenseDetail(
        id=expense.id,
        device_uuid=str(expense.device_uuid),
        employee_id=expense.employee_id,
        employee_name=employee_name,
        amount=float(expense.amount) if expense.amount else None,
        currency=expense.currency or "EGP",
        vendor=expense.vendor,
        category=expense.category,
        project=expense.project,
        notes=expense.notes,
        status=expense.status.value
        if hasattr(expense.status, "value")
        else str(expense.status),
        raw_transcription=expense.raw_transcription,
        audio_path=expense.audio_path,
        image_path=expense.image_path,
        latitude=expense.latitude,
        longitude=expense.longitude,
        location_accuracy=expense.location_accuracy,
        location_captured_at=expense.location_captured_at,
        corrections=corrections,
        created_at=expense.created_at,
        updated_at=expense.updated_at,
    )


@router.get("/{expense_id}/media/{media_type}")
async def get_expense_media(
    expense_id: int,
    media_type: str,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Stream audio or image file for an expense (admin only)."""
    if media_type not in ("audio", "image"):
        raise HTTPException(status_code=400, detail="media_type must be 'audio' or 'image'")

    stmt = select(Expense).where(Expense.id == expense_id)
    result = await session.execute(stmt)
    expense = result.scalar_one_or_none()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    path = expense.audio_path if media_type == "audio" else expense.image_path
    if not path or not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="File not found")

    media_map = {
        ".wav": "audio/wav",
        ".mp3": "audio/mpeg",
        ".m4a": "audio/mp4",
        ".webm": "audio/webm",
        ".ogg": "audio/ogg",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
    }
    ext = os.path.splitext(path)[1].lower()
    content_type = media_map.get(ext, "application/octet-stream")
    return FileResponse(path, media_type=content_type)


@router.patch("/{expense_id}/status")
async def update_expense_status(
    expense_id: int,
    data: ExpenseStatusUpdate,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Change an expense's status."""
    stmt = select(Expense).where(Expense.id == expense_id)
    result = await session.execute(stmt)
    expense = result.scalar_one_or_none()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    old_status = (
        expense.status.value
        if hasattr(expense.status, "value")
        else str(expense.status)
    )
    expense.status = data.status

    await log_action(
        session,
        admin_id=admin.id,
        action="expense.status_change",
        target_type="expense",
        target_id=str(expense_id),
        old_value={"status": old_status},
        new_value={"status": data.status},
        ip_address=_get_client_ip(request),
    )

    await session.commit()
    return {"id": expense_id, "status": data.status}


@router.delete("/{device_uuid}", status_code=204)
async def delete_expense_by_device_uuid(
    device_uuid: str,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Delete an expense and its associated corrections by device_uuid."""
    stmt = select(Expense).where(Expense.device_uuid == device_uuid)
    result = await session.execute(stmt)
    expense = result.scalar_one_or_none()

    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    corr_stmt = select(Correction).where(
        Correction.expense_device_uuid == expense.device_uuid
    )
    corr_result = await session.execute(corr_stmt)
    for corr in corr_result.scalars():
        await session.delete(corr)

    await log_action(
        session,
        admin_id=admin.id,
        action="expense.delete",
        target_type="expense",
        target_id=device_uuid,
        old_value={
            "vendor": expense.vendor,
            "amount": float(expense.amount) if expense.amount else None,
        },
        new_value=None,
        ip_address=_get_client_ip(request),
    )

    await session.delete(expense)
    await session.commit()
