"""Admin integration key management endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.models.admin_audit_log import AdminAuditLog
from app.repositories.admin_integration_repository import (
    create_key,
    list_keys,
    revoke_key,
    get_key,
)
from app.schemas.integration import (
    IntegrationKeyCreate,
    IntegrationKeyCreated,
    IntegrationKeyPublic,
)

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/integration", tags=["admin-integration"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _key_public(api_key) -> IntegrationKeyPublic:
    return IntegrationKeyPublic(
        id=api_key.id,
        label=api_key.label,
        key_prefix=api_key.key_prefix,
        created_at=api_key.created_at,
        expires_at=api_key.expires_at,
        last_used_at=api_key.last_used_at,
        revoked_at=api_key.revoked_at,
        request_count=api_key.request_count,
        is_active=api_key.is_active,
    )


async def _write_audit(
    db: AsyncSession,
    admin_id: int,
    action: str,
    target_id: str,
    ip_address: str,
):
    entry = AdminAuditLog(
        admin_id=admin_id,
        action=action,
        target_type="integration_api_key",
        target_id=target_id,
        ip_address=ip_address,
    )
    db.add(entry)
    await db.flush()


@router.post("/keys", response_model=IntegrationKeyCreated, status_code=201)
async def create_key_endpoint(
    body: IntegrationKeyCreate,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    api_key, raw_key = await create_key(
        db, label=body.label, created_by=admin.id, expires_at=body.expires_at
    )
    await _write_audit(
        db,
        admin.id,
        "integration_key.created",
        str(api_key.id),
        _get_client_ip(request),
    )
    await db.commit()

    return IntegrationKeyCreated(
        id=api_key.id,
        label=api_key.label,
        raw_key=raw_key,
        key_prefix=api_key.key_prefix,
        created_at=api_key.created_at,
        expires_at=api_key.expires_at,
    )


@router.get("/keys", response_model=list[IntegrationKeyPublic])
async def list_keys_endpoint(
    admin: Employee = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    keys = await list_keys(db)
    return [_key_public(k) for k in keys]


@router.delete("/keys/{key_id}", status_code=204)
async def revoke_key_endpoint(
    key_id: UUID,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        result = await revoke_key(db, key_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Key already revoked",
        )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Key not found",
        )

    await _write_audit(
        db, admin.id, "integration_key.revoked", str(key_id), _get_client_ip(request)
    )
    await db.commit()
