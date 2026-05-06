"""Admin repository for integration API key management."""

import secrets
import hashlib
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.models.integration_api_key import IntegrationApiKey

logger = structlog.get_logger(__name__)


async def create_key(
    db: AsyncSession,
    label: str,
    created_by: int,
    expires_at: datetime | None = None,
) -> tuple[IntegrationApiKey, str]:
    raw_key = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
    key_prefix = raw_key[:8]

    api_key = IntegrationApiKey(
        label=label,
        key_hash=key_hash,
        key_prefix=key_prefix,
        created_by=created_by,
        expires_at=expires_at,
    )
    db.add(api_key)
    await db.flush()
    return api_key, raw_key


async def list_keys(db: AsyncSession) -> list[IntegrationApiKey]:
    stmt = select(IntegrationApiKey).order_by(IntegrationApiKey.created_at.desc())
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_key(db: AsyncSession, key_id: UUID) -> IntegrationApiKey | None:
    stmt = select(IntegrationApiKey).where(IntegrationApiKey.id == key_id)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def revoke_key(db: AsyncSession, key_id: UUID) -> IntegrationApiKey | None:
    api_key = await get_key(db, key_id)
    if not api_key:
        return None
    if api_key.revoked_at is not None:
        raise ValueError("Key already revoked")
    api_key.revoked_at = datetime.now(timezone.utc)
    await db.flush()
    return api_key
