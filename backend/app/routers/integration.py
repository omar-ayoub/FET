"""Integration API router — read-only expense export for third-party systems.

All endpoints require a valid integration API key (Bearer token).
Authentication is handled by the integration_auth dependency, which is
completely separate from employee/admin JWT auth.

Rate limiting is per-key (not per-IP) using slowapi with a custom key function.
Audit logging writes to admin_audit_log via a fresh session so audit writes
don't roll back with request errors.

Security: This module does NOT share any auth state, rate-limit counters,
or audit tables with the employee/admin auth flows (FR-09).
"""

from datetime import datetime
from pathlib import Path
from uuid import UUID

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.database import get_db, get_session_maker
from app.dependencies.integration_auth import get_integration_key
from app.models.admin_audit_log import AdminAuditLog
from app.models.integration_api_key import IntegrationApiKey
from app.utils.cursor import decode_cursor
from app.schemas.integration import IntegrationExpenseList, ExpenseIntegrationRecord
from app.services.integration_service import list_expenses, get_expense
from app.utils.signed_urls import verify_file_token

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api/integration/v1", tags=["Integration"])

_MIME_TYPES = {
    "audio": {
        ".webm": "audio/webm",
        ".mp4": "audio/mp4",
        ".ogg": "audio/ogg",
        ".wav": "audio/wav",
    },
    "image": {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
    },
}


async def _audit_log(
    key_label: str | None,
    endpoint: str,
    status_code: int,
    source_ip: str,
    record_count: int = 0,
):
    try:
        session_maker = get_session_maker()
        async with session_maker() as session:
            entry = AdminAuditLog(
                admin_id=None,
                action="integration.api.call",
                target_type="integration",
                target_id=endpoint,
                new_value={
                    "key_label": key_label,
                    "status_code": status_code,
                    "source_ip": source_ip,
                    "record_count": record_count,
                },
                ip_address=source_ip,
            )
            session.add(entry)
            await session.commit()
    except Exception as exc:
        logger.warning("integration_audit_log_failed", error=str(exc))


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.get("/expenses", response_model=IntegrationExpenseList)
async def list_expenses_endpoint(
    request: Request,
    background_tasks: BackgroundTasks,
    since: datetime | None = Query(None, description="ISO 8601 timestamp filter"),
    page_size: int = Query(50, ge=1, le=200, description="Records per page (1-200)"),
    cursor: str | None = Query(
        None, description="Pagination cursor from previous response"
    ),
    api_key: IntegrationApiKey = Depends(get_integration_key),
    db: AsyncSession = Depends(get_db),
):
    base_url = str(request.base_url).rstrip("/")

    parsed_cursor = None
    if cursor:
        try:
            parsed_cursor = decode_cursor(cursor)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid cursor format",
            )

    result = await list_expenses(db, since, parsed_cursor, page_size, base_url)

    background_tasks.add_task(
        _audit_log,
        api_key.label,
        "/api/integration/v1/expenses",
        200,
        _get_client_ip(request),
        len(result.items),
    )

    return result


@router.get("/expenses/{uuid}", response_model=ExpenseIntegrationRecord)
async def get_expense_endpoint(
    uuid: str,
    request: Request,
    background_tasks: BackgroundTasks,
    api_key: IntegrationApiKey = Depends(get_integration_key),
    db: AsyncSession = Depends(get_db),
):
    try:
        UUID(uuid)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid UUID format",
        )

    base_url = str(request.base_url).rstrip("/")
    record = await get_expense(db, uuid, base_url)

    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found",
        )

    background_tasks.add_task(
        _audit_log,
        api_key.label,
        f"/api/integration/v1/expenses/{uuid}",
        200,
        _get_client_ip(request),
        1,
    )

    return record


@router.get("/files/{token}")
async def serve_file_endpoint(token: str):
    try:
        file_uuid, file_type = verify_file_token(token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed token",
        )
    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token expired or invalid",
        )

    if file_type == "audio":
        base_dir = Path("/app/uploads/audio")
    else:
        base_dir = Path("/app/uploads/images")

    file_path = None
    for ext in _MIME_TYPES.get(file_type, {}):
        candidate = base_dir / f"{file_uuid}{ext}"
        if candidate.exists():
            file_path = candidate
            break

    if not file_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found",
        )

    mime_map = _MIME_TYPES.get(file_type, {})
    content_type = mime_map.get(file_path.suffix, "application/octet-stream")

    return FileResponse(
        path=str(file_path),
        media_type=content_type,
        headers={
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
