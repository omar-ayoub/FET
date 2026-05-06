"""Admin system health and stats endpoints."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.repositories.admin_repo import AdminRepository
from app.schemas.admin_security import SystemStatsResponse
from app.services.health import HealthService

router = APIRouter(prefix="/system", tags=["admin-system"])


@router.get("/health")
async def extended_health(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Extended health check with database details."""
    health_svc = HealthService(session)
    health = await health_svc.get_health_status()
    return health


@router.get("/stats", response_model=SystemStatsResponse)
async def system_stats(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get system-wide aggregate statistics."""
    repo = AdminRepository(session)
    stats = await repo.get_system_stats()
    return SystemStatsResponse(**stats)
