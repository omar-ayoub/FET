from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_employee
from app.models.employee import Employee
from app.schemas.corrections import BatchCorrectionsRequest, BatchCorrectionsResponse
from app.services.correction_service import batch_ingest


router = APIRouter()


@router.post("/api/corrections/batch")
async def batch_corrections(
    request: BatchCorrectionsRequest,
    current_employee: Employee = Depends(get_current_employee),
    session: AsyncSession = Depends(get_db),
):
    result = await batch_ingest(
        db=session,
        corrections=request.corrections,
        employee_id=current_employee.id,
    )

    return BatchCorrectionsResponse(**result)
