"""Admin employee management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.models.expense import Expense
from app.repositories.admin_repo import AdminRepository
from app.schemas.admin_employee import (
    EmployeeCreate,
    EmployeeCreatedResponse,
    EmployeeDetail,
    EmployeeListItem,
    EmployeeListResponse,
    EmployeeUpdate,
)
from app.schemas.admin_expense import AdminExpenseListItem, AdminExpenseListResponse
from app.schemas.admin_usage import UsageSummaryItem, UsageSummaryResponse
from app.services.admin_service import create_employee, update_employee

router = APIRouter(prefix="/employees", tags=["admin-employees"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("", response_model=EmployeeListResponse)
async def list_employees(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """List all employees with expense count and AI cost totals."""
    repo = AdminRepository(session)
    rows = await repo.list_employees()

    items = [
        EmployeeListItem(
            id=r["employee"].id,
            name=r["employee"].name,
            email=r["employee"].email,
            is_active=r["employee"].is_active,
            is_admin=r["employee"].is_admin,
            expense_count=r["expense_count"],
            ai_cost_total=r["ai_cost_total"],
            created_at=r["employee"].created_at,
        )
        for r in rows
    ]

    return EmployeeListResponse(employees=items, total=len(items))


@router.post("", response_model=EmployeeCreatedResponse, status_code=status.HTTP_201_CREATED)
async def create_new_employee(
    request: Request,
    data: EmployeeCreate,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Create a new employee."""
    if data.is_admin and not data.admin_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="admin_password required when creating an admin",
        )

    try:
        employee = await create_employee(
            session,
            name=data.name,
            email=data.email,
            password=data.password,
            pin=data.pin,
            is_admin=data.is_admin,
            admin_password=data.admin_password,
            created_by_admin_id=admin.id,
            ip_address=_get_client_ip(request),
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(e)
        )
    await session.commit()

    credentials_email_sent = False
    notify_to = data.notify_email
    if notify_to:
        try:
            from app.services.email_service import send_credentials_email
            send_credentials_email(notify_to, employee.name, data.email, data.password)
            credentials_email_sent = True
        except Exception:
            pass

    return EmployeeCreatedResponse(
        id=employee.id,
        name=employee.name,
        email=employee.email,
        is_active=employee.is_active,
        is_admin=employee.is_admin,
        credentials_email_sent=credentials_email_sent,
    )


@router.get("/{employee_id}", response_model=EmployeeDetail)
async def get_employee_detail(
    employee_id: int,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get detailed employee info with usage stats."""
    repo = AdminRepository(session)
    employee = await repo.get_employee(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    stats = await repo.get_employee_stats(employee_id)

    return EmployeeDetail(
        id=employee.id,
        name=employee.name,
        email=employee.email,
        is_active=employee.is_active,
        is_admin=employee.is_admin,
        expense_count=stats["expense_count"],
        ai_cost_total=stats["ai_cost_total"],
        created_at=employee.created_at,
        updated_at=employee.updated_at,
    )


@router.patch("/{employee_id}", response_model=EmployeeDetail)
async def update_employee_endpoint(
    employee_id: int,
    request: Request,
    data: EmployeeUpdate,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Update an employee (name, PIN, status, admin)."""
    repo = AdminRepository(session)
    employee = await repo.get_employee(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    try:
        employee = await update_employee(
            session,
            employee,
            name=data.name,
            is_active=data.is_active,
            is_admin=data.is_admin,
            new_pin=data.new_pin,
            new_password=data.new_password,
            admin_password=data.admin_password,
            updated_by_admin_id=admin.id,
            ip_address=_get_client_ip(request),
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(e)
        )
    await session.commit()

    if data.new_password and data.notify_email:
        try:
            from app.services.email_service import send_credentials_email
            login_email = employee.email or ""
            send_credentials_email(data.notify_email, employee.name, login_email, data.new_password)
        except Exception:
            pass

    stats = await repo.get_employee_stats(employee_id)

    return EmployeeDetail(
        id=employee.id,
        name=employee.name,
        email=employee.email,
        is_active=employee.is_active,
        is_admin=employee.is_admin,
        expense_count=stats["expense_count"],
        ai_cost_total=stats["ai_cost_total"],
        created_at=employee.created_at,
        updated_at=employee.updated_at,
    )


@router.get("/{employee_id}/expenses", response_model=AdminExpenseListResponse)
async def get_employee_expenses(
    employee_id: int,
    page: int = 1,
    size: int = 20,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get paginated expenses for a specific employee."""
    from sqlalchemy import func

    # Verify employee exists
    repo = AdminRepository(session)
    employee = await repo.get_employee(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    count_stmt = select(func.count(Expense.id)).where(
        Expense.employee_id == employee_id
    )
    total_result = await session.execute(count_stmt)
    total = total_result.scalar() or 0

    stmt = (
        select(Expense)
        .where(Expense.employee_id == employee_id)
        .order_by(Expense.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    )
    result = await session.execute(stmt)
    expenses = result.scalars().all()

    items = [
        AdminExpenseListItem(
            id=e.id,
            device_uuid=str(e.device_uuid),
            employee_id=e.employee_id,
            employee_name=employee.name,
            amount=float(e.amount) if e.amount else None,
            currency=e.currency or "EGP",
            vendor=e.vendor,
            category=e.category,
            project=e.project,
            status=e.status.value if hasattr(e.status, "value") else str(e.status),
            raw_transcription=e.raw_transcription,
            created_at=e.created_at,
        )
        for e in expenses
    ]

    return AdminExpenseListResponse(expenses=items, total=total, page=page, size=size)


@router.get("/{employee_id}/usage", response_model=UsageSummaryResponse)
async def get_employee_usage(
    employee_id: int,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get AI usage breakdown for a specific employee."""
    from app.repositories.usage_repo import get_usage_by_employee

    # Verify employee exists
    repo = AdminRepository(session)
    employee = await repo.get_employee(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    logs = await get_usage_by_employee(session, employee_id, limit=1000)

    # Aggregate by model
    agg: dict[str, dict] = {}
    for log in logs:
        key = log.model
        if key not in agg:
            agg[key] = {
                "call_count": 0,
                "total_input_tokens": 0,
                "total_output_tokens": 0,
                "total_tokens": 0,
                "total_cost_usd": 0.0,
            }
        agg[key]["call_count"] += 1
        agg[key]["total_input_tokens"] += log.input_tokens
        agg[key]["total_output_tokens"] += log.output_tokens
        agg[key]["total_tokens"] += log.total_tokens
        agg[key]["total_cost_usd"] += log.estimated_cost_usd

    items = [
        UsageSummaryItem(
            employee_id=employee_id,
            employee_name=employee.name,
            model=model,
            **data,
        )
        for model, data in agg.items()
    ]

    return UsageSummaryResponse(summary=items)
