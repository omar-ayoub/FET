from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_employee
from app.models.employee import Employee
from app.schemas.glossary import GlossarySyncRequest, GlossarySyncResponse
from app.services.glossary_service import sync_entries


router = APIRouter()


@router.post("/api/glossary/sync")
async def sync_glossary(
    request: GlossarySyncRequest,
    current_employee: Employee = Depends(get_current_employee),
    session: AsyncSession = Depends(get_db),
):
    result = await sync_entries(
        db=session,
        entries=request.entries,
    )

    return GlossarySyncResponse(**result)
