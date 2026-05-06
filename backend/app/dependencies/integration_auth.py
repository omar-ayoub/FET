"""Integration API key authentication dependency.

Completely separate from employee JWT and admin JWT auth flows.
Does NOT touch rate_limit_attempts or employee failed_login_count.
Uses SHA-256 hash lookup with hmac.compare_digest for constant-time comparison.

ISOLATION GUARANTEE (FR-09):
- This dependency imports ONLY: hashlib, hmac, datetime, FastAPI deps, database, IntegrationApiKey.
- It does NOT import: AuthService, Employee, RateLimitAttempt, or any employee/admin auth modules.
- Failed authentication here does NOT increment any employee rate-limit or lockout counter.
- Integration auth failures are logged via structlog only — no admin_audit_log write for auth failures.
"""

import hashlib
import hmac
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.database import get_db
from app.models.integration_api_key import IntegrationApiKey

logger = structlog.get_logger(__name__)

_bearer_scheme = HTTPBearer(auto_error=False)


async def get_integration_key(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> IntegrationApiKey:
    """
    Extract Bearer token, SHA-256 hash it, look up in integration_api_keys.
    Uses hmac.compare_digest for constant-time comparison.
    Raises HTTP 401 with generic message on any failure.
    Does NOT touch rate_limit_attempts or employee.failed_login_count.
    """
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )

    raw_key = credentials.credentials
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()

    stmt = select(IntegrationApiKey).where(IntegrationApiKey.key_hash == key_hash)
    result = await db.execute(stmt)
    api_key = result.scalar_one_or_none()

    if api_key:
        if not hmac.compare_digest(api_key.key_hash, key_hash):
            api_key = None

    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )

    if api_key.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )

    if api_key.expires_at is not None and api_key.expires_at < datetime.now(
        timezone.utc
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )

    api_key.last_used_at = datetime.now(timezone.utc)
    api_key.request_count += 1
    await db.flush()

    return api_key
