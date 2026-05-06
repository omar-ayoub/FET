"""Admin glossary management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_admin
from app.models.employee import Employee
from app.models.entity_glossary import EntityGlossary
from app.schemas.admin_glossary import (
    GlossaryCreateRequest,
    GlossaryListItem,
    GlossaryListResponse,
    GlossaryUpdateRequest,
)
from app.services.admin_audit_service import log_action

router = APIRouter(prefix="/glossary", tags=["admin-glossary"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("", response_model=GlossaryListResponse)
async def list_glossary(
    field_name: str | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """List glossary entries with pagination and filters."""
    base = select(EntityGlossary)
    count_base = select(func.count(EntityGlossary.id))

    if field_name:
        base = base.where(EntityGlossary.field_name == field_name)
        count_base = count_base.where(EntityGlossary.field_name == field_name)
    if search:
        search_filter = EntityGlossary.canonical_value.ilike(f"%{search}%")
        base = base.where(search_filter)
        count_base = count_base.where(search_filter)

    total_result = await session.execute(count_base)
    total = total_result.scalar() or 0

    stmt = base.order_by(EntityGlossary.usage_count.desc()).offset(
        (page - 1) * size
    ).limit(size)
    result = await session.execute(stmt)
    entries = result.scalars().all()

    items = [
        GlossaryListItem(
            id=e.id,
            field_name=e.field_name,
            canonical_value=e.canonical_value,
            aliases=e.aliases or [],
            usage_count=e.usage_count,
            is_active=e.is_active,
            last_used_at=e.last_used_at,
        )
        for e in entries
    ]

    return GlossaryListResponse(entries=items, total=total, page=page, size=size)


@router.post("", status_code=201)
async def create_glossary_entry(
    data: GlossaryCreateRequest,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Create a new glossary entry."""
    entry = EntityGlossary(
        field_name=data.field_name,
        canonical_value=data.canonical_value,
        aliases=data.aliases,
        is_active=data.is_active,
        usage_count=0,
    )
    session.add(entry)
    await session.flush()

    await log_action(
        session,
        admin_id=admin.id,
        action="glossary.create",
        target_type="glossary",
        target_id=str(entry.id),
        new_value={"field_name": data.field_name, "canonical_value": data.canonical_value},
        ip_address=_get_client_ip(request),
    )

    await session.commit()

    return GlossaryListItem(
        id=entry.id,
        field_name=entry.field_name,
        canonical_value=entry.canonical_value,
        aliases=entry.aliases or [],
        usage_count=entry.usage_count,
        is_active=entry.is_active,
        last_used_at=entry.last_used_at,
    )


@router.put("/{entry_id}")
async def update_glossary_entry(
    entry_id: int,
    data: GlossaryUpdateRequest,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Update a glossary entry."""
    stmt = select(EntityGlossary).where(EntityGlossary.id == entry_id)
    result = await session.execute(stmt)
    entry = result.scalar_one_or_none()

    if not entry:
        raise HTTPException(status_code=404, detail="Glossary entry not found")

    old_value = {
        "canonical_value": entry.canonical_value,
        "aliases": entry.aliases,
        "is_active": entry.is_active,
    }

    if data.canonical_value is not None:
        entry.canonical_value = data.canonical_value
    if data.aliases is not None:
        entry.aliases = data.aliases
    if data.is_active is not None:
        entry.is_active = data.is_active

    await log_action(
        session,
        admin_id=admin.id,
        action="glossary.update",
        target_type="glossary",
        target_id=str(entry_id),
        old_value=old_value,
        new_value=data.model_dump(exclude_none=True),
        ip_address=_get_client_ip(request),
    )

    await session.commit()

    return GlossaryListItem(
        id=entry.id,
        field_name=entry.field_name,
        canonical_value=entry.canonical_value,
        aliases=entry.aliases or [],
        usage_count=entry.usage_count,
        is_active=entry.is_active,
        last_used_at=entry.last_used_at,
    )


@router.delete("/{entry_id}", status_code=204)
async def delete_glossary_entry(
    entry_id: int,
    request: Request,
    admin: Employee = Depends(get_current_admin),
    session: AsyncSession = Depends(get_db),
):
    """Delete a glossary entry."""
    stmt = select(EntityGlossary).where(EntityGlossary.id == entry_id)
    result = await session.execute(stmt)
    entry = result.scalar_one_or_none()

    if not entry:
        raise HTTPException(status_code=404, detail="Glossary entry not found")

    await log_action(
        session,
        admin_id=admin.id,
        action="glossary.delete",
        target_type="glossary",
        target_id=str(entry_id),
        old_value={"field_name": entry.field_name, "canonical_value": entry.canonical_value},
        ip_address=_get_client_ip(request),
    )

    await session.delete(entry)
    await session.commit()
