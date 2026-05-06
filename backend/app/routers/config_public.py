"""Public client configuration endpoint — no auth required."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.prompts import ALLOWED_CATEGORIES
from app.schemas.admin_config import ClientConfig
from app.services.config_service import get_config

router = APIRouter(prefix="/api/config", tags=["config"])


@router.get("/client", response_model=ClientConfig)
async def get_client_config(session: AsyncSession = Depends(get_db)):
    """Return client-facing feature flags and settings.

    No authentication required. Frontend fetches this on app load.
    """
    allowed_categories = await get_config(
        session, "ai.allowed_categories", ALLOWED_CATEGORIES
    )
    camera_enabled = await get_config(
        session, "feature.camera_capture_enabled", True
    )
    own_money_enabled = await get_config(
        session, "feature.own_money_toggle_enabled", True
    )
    status_labels = await get_config(
        session, "feature.status_labels_default", False
    )
    default_lang = await get_config(
        session, "frontend.default_language", "ar"
    )
    default_theme = await get_config(
        session, "frontend.default_theme", "system"
    )
    max_recording = await get_config(
        session, "frontend.max_recording_duration_seconds", 120
    )
    sync_retries = await get_config(
        session, "frontend.sync_max_retries", 10
    )
    purge_days = await get_config(
        session, "frontend.auto_purge_days", 30
    )

    return ClientConfig(
        allowed_categories=allowed_categories,
        camera_capture_enabled=camera_enabled,
        own_money_toggle_enabled=own_money_enabled,
        status_labels_default=status_labels,
        default_language=default_lang,
        default_theme=default_theme,
        max_recording_duration_seconds=max_recording,
        sync_max_retries=sync_retries,
        auto_purge_days=purge_days,
    )
