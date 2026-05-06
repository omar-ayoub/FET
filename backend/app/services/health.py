import datetime
from typing import Literal

import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings

logger = structlog.get_logger(__name__)


class HealthService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def check_db(self) -> Literal["connected", "disconnected"]:
        start_time = datetime.datetime.now()
        try:
            await self.session.execute(text("SELECT 1"))
            latency_ms = (
                datetime.datetime.now() - start_time
            ).total_seconds() * 1000
            logger.info(
                "database_check_success",
                latency_ms=latency_ms,
            )
            return "connected"
        except Exception as e:
            latency_ms = (
                datetime.datetime.now() - start_time
            ).total_seconds() * 1000
            logger.error(
                "database_check_failed",
                latency_ms=latency_ms,
                error_type=type(e).__name__,
                error_message=str(e),
            )
            return "disconnected"

    async def get_health_status(self) -> dict:
        db_status = await self.check_db()
        from app.services.audio import NormalizationService
        ffmpeg_status = await NormalizationService().check_ffmpeg()

        app_status: str
        if db_status == "connected" and ffmpeg_status.status == "available":
            app_status = "healthy"
        elif db_status == "connected" or ffmpeg_status.status == "available":
            app_status = "degraded"
        else:
            app_status = "unhealthy"

        return {
            "status": app_status,
            "database": db_status,
            "ffmpeg": ffmpeg_status.model_dump(),
            "version": settings.app_version,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }
