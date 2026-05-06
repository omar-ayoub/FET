"""Runtime configuration service with in-memory TTL cache.

Reads from the app_config database table, falls back to hardcoded defaults.
Cache refreshes every 60 seconds.
"""
import time
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.models.app_config import AppConfig

logger = structlog.get_logger(__name__)

# In-memory cache — module-level singleton
_cache: dict[str, Any] = {}
_cache_time: float = 0.0
_CACHE_TTL: float = 60.0


async def _refresh_cache(db: AsyncSession) -> None:
    """Reload all config entries from the database into the cache."""
    global _cache, _cache_time
    stmt = select(AppConfig)
    result = await db.execute(stmt)
    rows = result.scalars().all()
    _cache = {row.config_key: row.config_value for row in rows}
    _cache_time = time.monotonic()
    logger.debug("config_cache_refreshed", entry_count=len(_cache))


def _cache_is_stale() -> bool:
    return (time.monotonic() - _cache_time) > _CACHE_TTL


async def get_config(db: AsyncSession, key: str, default: Any = None) -> Any:
    """Get a config value by key, with fallback to default.

    Reads from in-memory cache. Refreshes from DB if cache is older than 60s.
    """
    if _cache_is_stale():
        try:
            await _refresh_cache(db)
        except Exception:
            logger.warning("config_cache_refresh_failed", key=key)
            if key in _cache:
                return _cache[key]
            return default

    return _cache.get(key, default)


async def get_all_config(db: AsyncSession) -> list[dict]:
    """Get all config entries as a list of dicts (for admin UI)."""
    stmt = select(AppConfig).order_by(AppConfig.category, AppConfig.config_key)
    result = await db.execute(stmt)
    rows = result.scalars().all()
    return [
        {
            "id": row.id,
            "config_key": row.config_key,
            "config_value": row.config_value,
            "description": row.description,
            "category": row.category,
            "updated_by": row.updated_by,
            "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        }
        for row in rows
    ]


async def get_config_by_key(db: AsyncSession, key: str) -> AppConfig | None:
    """Get a single config row by key."""
    stmt = select(AppConfig).where(AppConfig.config_key == key)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def set_config(
    db: AsyncSession,
    key: str,
    value: Any,
    admin_id: int | None = None,
) -> AppConfig:
    """Update an existing config entry's value. Refreshes cache immediately."""
    global _cache, _cache_time

    stmt = select(AppConfig).where(AppConfig.config_key == key)
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()

    if not row:
        raise ValueError(f"Config key '{key}' not found")

    old_value = row.config_value
    row.config_value = value
    row.updated_by = admin_id
    await db.flush()

    # Update cache immediately
    _cache[key] = value
    _cache_time = time.monotonic()

    logger.info("config_updated", key=key, admin_id=admin_id)
    return row


async def upsert_config(
    db: AsyncSession,
    key: str,
    value: Any,
    description: str | None = None,
    category: str = "prompt",
) -> tuple[AppConfig, bool]:
    """Insert or update a config entry. Returns (row, created)."""
    stmt = select(AppConfig).where(AppConfig.config_key == key)
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()

    if row:
        row.config_value = value
        if description is not None:
            row.description = description
        await db.flush()
        return row, False

    row = AppConfig(
        config_key=key,
        config_value=value,
        description=description,
        category=category,
    )
    db.add(row)
    await db.flush()
    return row, True


def invalidate_cache() -> None:
    """Force cache to refresh on next read."""
    global _cache_time
    _cache_time = 0.0
