from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    UploadFile,
    File,
    Form,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_employee
from app.dependencies.rate_limit import limiter
from app.models.employee import Employee
from app.schemas.expenses import ExpenseUploadMetadata, ExpenseUploadResponse
from app.services.expense_service import upload_expense, update_expense


router = APIRouter()


@router.post("/api/expenses", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def upload_expense_endpoint(
    request: Request,
    current_employee: Employee = Depends(get_current_employee),
    session: AsyncSession = Depends(get_db),
    audio_file: UploadFile | None = File(None),
    image_file: UploadFile | None = File(None),
    metadata: str = Form(...),
):
    expense_metadata = ExpenseUploadMetadata.model_validate_json(metadata)

    expense, created = await upload_expense(
        db=session,
        employee_id=current_employee.id,
        metadata=expense_metadata,
        audio_file=audio_file,
        image_file=image_file,
    )

    if not created:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Expense with device_uuid {expense.device_uuid} already exists",
        )

    return ExpenseUploadResponse(
        id=expense.id,
        device_uuid=str(expense.device_uuid),
        status=expense.status.value,
        created=created,
    )


@router.put("/api/expenses/{device_uuid}")
@limiter.limit("10/minute")
async def update_expense_endpoint(
    request: Request,
    device_uuid: str,
    current_employee: Employee = Depends(get_current_employee),
    session: AsyncSession = Depends(get_db),
    audio_file: UploadFile | None = File(None),
    image_file: UploadFile | None = File(None),
    metadata: str = Form(...),
):
    expense_metadata = ExpenseUploadMetadata.model_validate_json(metadata)

    expense = await update_expense(
        db=session,
        device_uuid=device_uuid,
        employee_id=current_employee.id,
        metadata=expense_metadata,
        audio_file=audio_file,
        image_file=image_file,
    )

    return ExpenseUploadResponse(
        id=expense.id,
        device_uuid=str(expense.device_uuid),
        status=expense.status.value,
        created=False,
    )
