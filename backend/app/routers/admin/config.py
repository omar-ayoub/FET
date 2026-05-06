"""Admin configuration management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.prompts import ALLOWED_CATEGORIES
from app.schemas.admin_config import ClientConfig, ConfigEntry, ConfigListResponse, ConfigUpdate
from app.services.admin_audit_service import log_action
from app.services.config_service import get_all_config, get_config, get_config_by_key, set_config

router = APIRouter(prefix="/config", tags=["admin-config"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("", response_model=ConfigListResponse)
async def list_config(
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """List all configuration entries."""
    rows = await get_all_config(session)
    items = [ConfigEntry(**r) for r in rows]
    return ConfigListResponse(configs=items, total=len(items))


@router.get("/{config_key:path}", response_model=ConfigEntry)
async def get_config_entry(
    config_key: str,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Get a single config entry by key."""
    row = await get_config_by_key(session, config_key)
    if not row:
        raise HTTPException(status_code=404, detail=f"Config key '{config_key}' not found")

    return ConfigEntry(
        id=row.id,
        config_key=row.config_key,
        config_value=row.config_value,
        description=row.description,
        category=row.category,
        updated_by=row.updated_by,
        updated_at=row.updated_at.isoformat() if row.updated_at else None,
    )


@router.put("/{config_key:path}", response_model=ConfigEntry)
async def update_config_entry(
    config_key: str,
    data: ConfigUpdate,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Update a config entry's value."""
    old_row = await get_config_by_key(session, config_key)
    if not old_row:
        raise HTTPException(status_code=404, detail=f"Config key '{config_key}' not found")

    old_value = old_row.config_value

    row = await set_config(session, config_key, data.config_value, admin_id=admin.id)

    await log_action(
        session,
        admin_id=admin.id,
        action="config.update",
        target_type="config",
        target_id=config_key,
        old_value={"config_value": old_value},
        new_value={"config_value": data.config_value},
        ip_address=_get_client_ip(request),
    )

    await session.commit()

    return ConfigEntry(
        id=row.id,
        config_key=row.config_key,
        config_value=row.config_value,
        description=row.description,
        category=row.category,
        updated_by=row.updated_by,
        updated_at=row.updated_at.isoformat() if row.updated_at else None,
    )
