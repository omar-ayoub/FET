"""
Infrastructure smoke tests — FR-001, FR-002, FR-003, FR-004.

Verifies server reachability, TLS, database, ffmpeg, HTTP redirect,
blocked internal tooling, and client config endpoint.
"""

import os

import httpx
import pytest


def _is_production() -> bool:
    return os.getenv("SMOKE_BASE_URL", "").startswith("https://")


class TestInfrastructure:
    """FR-001: Server health, database, and ffmpeg."""

    async def test_health_returns_ok_with_db_and_ffmpeg(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-001: GET /health returns 200 with healthy status, db connected, ffmpeg available.
        """
        resp = await smoke_client.get("/health")
        assert resp.status_code == 200, f"Health check failed: {resp.text}"

        data = resp.json()
        assert data.get("status") == "healthy", (
            f"Unexpected status: {data.get('status')}"
        )
        assert data.get("database") == "connected", (
            f"DB not connected: {data.get('database')}"
        )
        ffmpeg = data.get("ffmpeg", {})
        assert ffmpeg.get("status") == "available", f"ffmpeg not available: {ffmpeg}"

    async def test_config_returns_all_expected_keys(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-004: GET /api/config/client returns all expected runtime config keys.
        """
        resp = await smoke_client.get("/api/config/client")
        assert resp.status_code == 200, f"Config endpoint failed: {resp.text}"

        data = resp.json()

        categories = data.get("allowed_categories")
        assert isinstance(categories, list), (
            f"allowed_categories not a list: {type(categories)}"
        )
        assert len(categories) >= 1, "allowed_categories is empty"

        assert isinstance(data.get("camera_capture_enabled"), bool)
        assert isinstance(data.get("own_money_toggle_enabled"), bool)

        max_rec = data.get("max_recording_duration_seconds")
        assert isinstance(max_rec, (int, float)) and max_rec > 0

        retries = data.get("sync_max_retries")
        assert isinstance(retries, (int, float)) and retries > 0

        purge = data.get("auto_purge_days")
        assert isinstance(purge, (int, float)) and purge > 0


class TestSecurity:
    """FR-002, FR-003: TLS redirect and blocked internal tooling."""

    async def test_http_redirects_to_https(self):
        """
        FR-002: Plain HTTP request to the base URL redirects to HTTPS.
        """
        if not _is_production():
            pytest.skip("HTTPS redirect only applicable in production")

        async with httpx.AsyncClient(
            timeout=30.0,
            follow_redirects=False,
        ) as client:
            resp = await client.get("http://omarahmedayoub.xyz/health")

            assert resp.status_code in (
                301,
                302,
                303,
                307,
                308,
            ), f"Expected redirect, got {resp.status_code}"

            location = resp.headers.get("location", "")
            assert location.startswith("https://"), f"Redirect not to HTTPS: {location}"

    async def test_swagger_docs_not_exposed(self, smoke_client: httpx.AsyncClient):
        """
        FR-003: GET /docs must not serve FastAPI Swagger UI (internal tooling blocked).

        In production the SPA catch-all serves index.html (200) for unknown routes,
        so we verify the response does NOT contain FastAPI's swagger-ui markers.
        """
        if not _is_production():
            pytest.skip("Docs blocking only enforced in production")

        resp = await smoke_client.get("/docs")
        body = resp.text.lower()
        assert "swagger-ui" not in body and "swagger" not in body, (
            "FastAPI Swagger UI is publicly accessible"
        )

    async def test_redoc_not_exposed(self, smoke_client: httpx.AsyncClient):
        """
        FR-003: GET /redoc must not serve FastAPI ReDoc UI (internal tooling blocked).

        In production the SPA catch-all serves index.html (200) for unknown routes,
        so we verify the response does NOT contain ReDoc's script markers.
        """
        if not _is_production():
            pytest.skip("Docs blocking only enforced in production")

        resp = await smoke_client.get("/redoc")
        body = resp.text
        assert "<redoc " not in body, (
            "FastAPI ReDoc UI is publicly accessible"
        )
