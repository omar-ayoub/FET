"""
Integration tests for AI transcription endpoint (User Story 1).

Tests verify that POST /api/ai/transcribe correctly handles audio files,
authentication, file size validation, and OpenAI API interactions.
"""

import io
import struct
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import AsyncClient

from app.config import settings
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
    """Create a valid JWT token for test employee."""
    from jose import jwt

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


def _make_wav_bytes() -> bytes:
    """Build a minimal valid 16kHz mono WAV byte string."""
    buf = io.BytesIO()
    buf.write(b"RIFF")
    buf.write(struct.pack("<I", 36))
    buf.write(b"WAVE")
    buf.write(b"fmt ")
    buf.write(struct.pack("<I", 16))
    buf.write(struct.pack("<H", 1))
    buf.write(struct.pack("<H", 1))
    buf.write(struct.pack("<I", 16000))
    buf.write(struct.pack("<I", 32000))
    buf.write(struct.pack("<H", 2))
    buf.write(struct.pack("<H", 16))
    buf.write(b"data")
    buf.write(struct.pack("<I", 0))
    return buf.getvalue()


class TestAITranscribe:
    """Tests for /api/ai/transcribe endpoint."""

    async def test_transcribe_success_with_valid_jwt(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that transcribing with valid JWT and WAV bytes returns 200."""
        mock_response = MagicMock()
        mock_response.text = "اشتريت غداء من كنتاكي"
        mock_response.usage = MagicMock()
        mock_response.usage.input_tokens = 50
        mock_response.usage.output_tokens = 20

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.audio.transcriptions.create = AsyncMock(return_value=mock_response)

            wav_bytes = _make_wav_bytes()
            files = {"file": ("test.wav", io.BytesIO(wav_bytes), "audio/wav")}

            response = await async_client.post(
                "/api/ai/transcribe", headers=auth_headers, files=files
            )

        assert response.status_code == 200
        data = response.json()
        assert "transcription" in data
        assert data["transcription"] == "اشتريت غداء من كنتاكي"

    async def test_transcribe_unauthorized_without_jwt(self, async_client: AsyncClient):
        """Test that transcribing without JWT returns 401."""
        wav_bytes = _make_wav_bytes()
        files = {"file": ("test.wav", io.BytesIO(wav_bytes), "audio/wav")}

        response = await async_client.post("/api/ai/transcribe", files=files)

        assert response.status_code == 401

    async def test_transcribe_rejects_oversized_file(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that transcribing with file > 25 MB returns 413."""
        oversized_bytes = b"x" * (settings.ai_max_file_size_mb * 1024 * 1024 + 1)
        files = {"file": ("test.wav", io.BytesIO(oversized_bytes), "audio/wav")}

        response = await async_client.post(
            "/api/ai/transcribe", headers=auth_headers, files=files
        )

        assert response.status_code == 413
        assert "exceeds maximum size" in response.json()["detail"].lower()

    async def test_transcribe_rejects_empty_file(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that transcribing with empty file returns 400."""
        files = {"file": ("test.wav", io.BytesIO(b""), "audio/wav")}

        response = await async_client.post(
            "/api/ai/transcribe", headers=auth_headers, files=files
        )

        assert response.status_code == 400
