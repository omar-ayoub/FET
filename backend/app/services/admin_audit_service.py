"""Admin audit trail — logs every admin action for accountability."""
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.models.admin_audit_log import AdminAuditLog

logger = structlog.get_logger(__name__)


async def log_action(
    db: AsyncSession,
    *,
    admin_id: int | None,
    action: str,
    target_type: str,
    target_id: str | None = None,
    old_value: dict | None = None,
    new_value: dict | None = None,
    ip_address: str | None = None,
) -> None:
    """Record an admin action to the audit log. Non-blocking — swallows errors."""
    try:
        entry = AdminAuditLog(
            admin_id=admin_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            old_value=old_value,
            new_value=new_value,
            ip_address=ip_address,
        )
        db.add(entry)
        await db.flush()
        logger.info(
            "admin_audit_logged",
            admin_id=admin_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
        )
    except Exception:
        logger.warning(
            "admin_audit_log_failed",
            admin_id=admin_id,
            action=action,
            exc_info=True,
        )
