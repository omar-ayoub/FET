"""
Integration tests for audio normalization error paths (User Story 2).

Tests verify that POST /api/audio/normalize correctly rejects invalid inputs
with appropriate HTTP status codes and structured error responses.
"""

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient

from app.models.employee import Employee


@pytest_asyncio.fixture
async def test_employee(db_session):
    """Create a test employee for authentication."""
    employee = Employee(
        name="Test Employee",
        pin_hash="$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5NU7Vq1y5l0y2",
        is_active=True,
    )
    db_session.add(employee)
    await db_session.commit()
    await db_session.refresh(employee)
    return employee


@pytest_asyncio.fixture
async def auth_token(test_employee):
    """Create a valid JWT token for the test employee."""
    from datetime import datetime, timedelta, timezone
    from jose import jwt

    from app.config import settings

    now = datetime.now(timezone.utc)
    expiry = now + timedelta(hours=1)

    payload = {
        "sub": str(test_employee.id),
        "name": test_employee.name,
        "iat": int(now.timestamp()),
        "exp": int(expiry.timestamp()),
    }

    token = jwt.encode(payload, settings.secret_key, algorithm="HS256")
    return token


@pytest.fixture
def auth_headers(auth_token):
    """Return authorization headers with Bearer token."""
    return {"Authorization": f"Bearer {auth_token}"}


@pytest.fixture
def pdf_file():
    """Create a dummy PDF file for testing."""
    return io.BytesIO(b"%PDF-1.4\n%test pdf content")


@pytest.fixture
def oversized_file():
    """Create a file larger than 25MB limit."""
    return io.BytesIO(b"0" * (26 * 1024 * 1024))


@pytest.fixture
def corrupt_audio_file():
    """Create a corrupt audio file."""
    return io.BytesIO(b"not valid audio data")


def _error_code(response) -> str:
    """Extract error_code from either flat or nested FastAPI HTTPException detail."""
    data = response.json()
    if "error_code" in data:
        return data["error_code"]
    return data["detail"]["error_code"]


class TestAudioNormalizeErrors:
    """Tests for audio normalization error paths."""

    async def test_pdf_file_returns_415(
        self, async_client: AsyncClient, auth_headers, pdf_file
    ):
        """Test that uploading a PDF file returns HTTP 415 UNSUPPORTED_FORMAT."""
        files = {"audio": ("document.pdf", pdf_file, "application/pdf")}

        response = await async_client.post(
            "/api/audio/normalize", headers=auth_headers, files=files
        )

        assert response.status_code == 415
        assert _error_code(response) == "UNSUPPORTED_FORMAT"

    async def test_oversized_file_returns_413(
        self, async_client: AsyncClient, auth_headers, oversized_file
    ):
        """Test that uploading a file larger than 25MB returns HTTP 413 FILE_TOO_LARGE."""
        # Use audio/wav so the size check is reached (not the format check)
        files = {"audio": ("large.wav", oversized_file, "audio/wav")}

        response = await async_client.post(
            "/api/audio/normalize", headers=auth_headers, files=files
        )

        assert response.status_code == 413
        assert _error_code(response) == "FILE_TOO_LARGE"

    async def test_corrupt_audio_returns_422(
        self,
        async_client: AsyncClient,
        auth_headers,
        corrupt_audio_file,
    ):
        """Test that uploading corrupt audio returns HTTP 422 CORRUPT_AUDIO."""
        files = {"audio": ("corrupt.wav", corrupt_audio_file, "audio/wav")}

        response = await async_client.post(
            "/api/audio/normalize", headers=auth_headers, files=files
        )

        assert response.status_code == 422
        assert _error_code(response) == "CORRUPT_AUDIO"

    async def test_missing_auth_returns_401(
        self, async_client: AsyncClient, corrupt_audio_file
    ):
        """Test that uploading without Authorization header returns HTTP 401."""
        files = {"audio": ("test.wav", corrupt_audio_file, "audio/wav")}

        response = await async_client.post("/api/audio/normalize", files=files)

        assert response.status_code == 401

    async def test_invalid_token_returns_401(
        self, async_client: AsyncClient, corrupt_audio_file
    ):
        """Test that uploading with invalid token returns HTTP 401."""
        headers = {"Authorization": "Bearer invalid_token"}
        files = {"audio": ("test.wav", corrupt_audio_file, "audio/wav")}

        response = await async_client.post(
            "/api/audio/normalize", headers=headers, files=files
        )

        assert response.status_code == 401

    async def test_rate_limit_exceeded_returns_429(
        self,
        async_client: AsyncClient,
        auth_headers,
        pdf_file,
    ):
        """Test that exceeding rate limit returns HTTP 429 RATE_LIMIT_EXCEEDED."""
        files = {"audio": ("document.pdf", pdf_file, "application/pdf")}

        for _ in range(10):
            pdf_file.seek(0)
            await async_client.post(
                "/api/audio/normalize", headers=auth_headers, files=files
            )

        pdf_file.seek(0)
        response = await async_client.post(
            "/api/audio/normalize", headers=auth_headers, files=files
        )

        assert response.status_code == 429
        assert _error_code(response) == "RATE_LIMIT_EXCEEDED"
