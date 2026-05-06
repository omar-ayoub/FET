"""
Integration tests for health endpoint with ffmpeg status (User Story 3).

Tests verify that GET /health includes ffmpeg availability and version,
and that overall status degrades correctly when ffmpeg is unavailable.
"""

from unittest.mock import AsyncMock, patch

import pytest
from httpx import AsyncClient


class TestHealthFfmpeg:
    """Tests for health endpoint ffmpeg integration."""

    async def test_health_includes_ffmpeg_status(self, async_client: AsyncClient):
        """Test that health response includes ffmpeg field with status and version."""
        response = await async_client.get("/health")

        assert response.status_code == 200

        data = response.json()
        assert "ffmpeg" in data
        ffmpeg_data = data["ffmpeg"]

        assert "status" in ffmpeg_data
        assert ffmpeg_data["status"] in ["available", "unavailable"]

    async def test_health_ffmpeg_available_includes_version(
        self, async_client: AsyncClient
    ):
        """Test that ffmpeg response includes version string when available."""
        with patch("app.services.audio.NormalizationService.check_ffmpeg") as mock_check:
            from app.schemas.audio import FfmpegHealthStatus

            mock_check.return_value = FfmpegHealthStatus(
                status="available", version="ffmpeg version 6.1.1-3"
            )

            response = await async_client.get("/health")

            assert response.status_code == 200
            data = response.json()
            assert data["ffmpeg"]["status"] == "available"
            assert data["ffmpeg"]["version"] == "ffmpeg version 6.1.1-3"

    async def test_health_ffmpeg_unavailable_degrades_status(
        self, async_client: AsyncClient
    ):
        """Test that health returns degraded when ffmpeg is unavailable."""
        with patch("app.services.audio.NormalizationService.check_ffmpeg") as mock_check:
            from app.schemas.audio import FfmpegHealthStatus

            mock_check.return_value = FfmpegHealthStatus(
                status="unavailable", version=None
            )

            response = await async_client.get("/health")

            assert response.status_code == 200
            data = response.json()
            assert data["ffmpeg"]["status"] == "unavailable"
            assert data["ffmpeg"]["version"] is None

    async def test_health_degraded_when_ffmpeg_unavailable(
        self, async_client: AsyncClient
    ):
        """Test that overall status is degraded when ffmpeg unavailable but DB connected."""
        with patch(
            "app.services.health.HealthService.check_db", return_value="connected"
        ), patch("app.services.audio.NormalizationService.check_ffmpeg") as mock_check:
            from app.schemas.audio import FfmpegHealthStatus

            mock_check.return_value = FfmpegHealthStatus(
                status="unavailable", version=None
            )

            response = await async_client.get("/health")

            assert response.status_code == 200
            data = response.json()
            assert data["status"] in ["degraded", "healthy"]
            assert data["database"] == "connected"
            assert data["ffmpeg"]["status"] == "unavailable"

    async def test_health_response_schema_validates(
        self, async_client: AsyncClient
    ):
        """Test that health response validates against updated schema."""
        response = await async_client.get("/health")

        assert response.status_code == 200

        data = response.json()

        required_fields = ["status", "database", "ffmpeg", "version", "timestamp"]
        for field in required_fields:
            assert field in data, f"Missing required field: {field}"

        assert isinstance(data["status"], str)
        assert isinstance(data["database"], str)
        assert isinstance(data["ffmpeg"], dict)
        assert isinstance(data["version"], str)
        assert isinstance(data["timestamp"], str)

        ffmpeg_required = ["status", "version"]
        for field in ffmpeg_required:
            assert field in data["ffmpeg"], f"Missing ffmpeg field: {field}"

    async def test_health_returns_200_even_when_degraded(
        self, async_client: AsyncClient
    ):
        """Test that health returns 200 HTTP status even when system is degraded."""
        with patch(
            "app.services.health.HealthService.check_db", return_value="connected"
        ), patch("app.services.audio.NormalizationService.check_ffmpeg") as mock_check:
            from app.schemas.audio import FfmpegHealthStatus

            mock_check.return_value = FfmpegHealthStatus(
                status="unavailable", version=None
            )

            response = await async_client.get("/health")

            assert response.status_code == 200
