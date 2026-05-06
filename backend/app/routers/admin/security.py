"""Admin security endpoints — rate limits and audit log."""
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.repositories.admin_repo import AdminRepository
from app.schemas.admin_security import (
    AuditLogEntry,
    AuditLogResponse,
    RateLimitEntry,
    RateLimitListResponse,
)
from app.services.admin_audit_service import log_action

router = APIRouter(prefix="/security", tags=["admin-security"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("/rate-limits", response_model=RateLimitListResponse)
async def list_rate_limits(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """View currently locked-out IPs."""
    repo = AdminRepository(session)
    lockouts = await repo.get_active_lockouts()
    items = [RateLimitEntry(**l) for l in lockouts]
    return RateLimitListResponse(lockouts=items)


@router.delete("/rate-limits/{ip_address}")
async def clear_rate_limit(
    ip_address: str,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Clear rate limit lockout for a specific IP."""
    repo = AdminRepository(session)
    deleted = await repo.clear_rate_limit(ip_address)

    await log_action(
        session,
        admin_id=admin.id,
        action="security.clear_rate_limit",
        target_type="rate_limit",
        target_id=ip_address,
        new_value={"deleted_attempts": deleted},
        ip_address=_get_client_ip(request),
    )

    await session.commit()
    return {"ip_address": ip_address, "deleted_attempts": deleted}


@router.get("/audit-log", response_model=AuditLogResponse)
async def list_audit_log(
    admin_id: int | None = None,
    action: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=100),
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """View admin audit log with optional filters."""
    repo = AdminRepository(session)
    entries, total = await repo.list_audit_logs(
        admin_id=admin_id, action=action, page=page, size=size
    )

    items = [AuditLogEntry(**e) for e in entries]
    return AuditLogResponse(entries=items, total=total, page=page, size=size)
