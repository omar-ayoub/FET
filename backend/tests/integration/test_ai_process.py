"""
Integration tests for AI process endpoint (User Story 4).

Tests verify that POST /api/ai/process correctly chains normalization,
transcription, and extraction in a single call.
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
from app.services.audio import NormalizationService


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


class TestAIProcess:
    """Tests for /api/ai/process endpoint."""

    async def test_process_full_success(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that processing with valid audio returns 200 with transcription and expense."""
        transcription_response = MagicMock()
        transcription_response.text = "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"
        transcription_response.usage = MagicMock()
        transcription_response.usage.input_tokens = 50
        transcription_response.usage.output_tokens = 20

        extraction_content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": null, "notes": null}'
        extraction_message = MagicMock()
        extraction_message.content = extraction_content
        extraction_choice = MagicMock()
        extraction_choice.message = extraction_message
        extraction_response = MagicMock()
        extraction_response.choices = [extraction_choice]
        extraction_response.usage = MagicMock()
        extraction_response.usage.prompt_tokens = 100
        extraction_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.audio.transcriptions.create = AsyncMock(return_value=transcription_response)
            mock_client.chat.completions.create = AsyncMock(return_value=extraction_response)

            wav_bytes = _make_wav_bytes()
            files = {"file": ("test.wav", io.BytesIO(wav_bytes), "audio/wav")}

            response = await async_client.post(
                "/api/ai/process", headers=auth_headers, files=files
            )

        assert response.status_code == 200
        data = response.json()
        assert "transcription" in data
        assert "expense" in data
        assert data["transcription"] == "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"
        assert data["expense"]["amount"] == 35.0
        assert data["expense"]["vendor"] == "KFC"
        assert data["extraction_error"] is None

    async def test_process_partial_failure_extraction_error(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that processing returns 200 with transcription when extraction fails."""
        transcription_response = MagicMock()
        transcription_response.text = "اشتريت غداء"
        transcription_response.usage = MagicMock()
        transcription_response.usage.input_tokens = 50
        transcription_response.usage.output_tokens = 20

        bad_content = '{"amount": 35.0}'
        bad_message = MagicMock()
        bad_message.content = bad_content
        bad_choice = MagicMock()
        bad_choice.message = bad_message
        bad_response = MagicMock()
        bad_response.choices = [bad_choice]
        bad_response.usage = MagicMock()
        bad_response.usage.prompt_tokens = 100
        bad_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.audio.transcriptions.create = AsyncMock(return_value=transcription_response)
            mock_client.chat.completions.create = AsyncMock(return_value=bad_response)

            wav_bytes = _make_wav_bytes()
            files = {"file": ("test.wav", io.BytesIO(wav_bytes), "audio/wav")}

            response = await async_client.post(
                "/api/ai/process", headers=auth_headers, files=files
            )

        assert response.status_code == 200
        data = response.json()
        assert data["transcription"] == "اشتريت غداء"
        assert data["expense"] is None
        assert data["extraction_error"] is not None
        assert "missing required fields" in data["extraction_error"].lower()

    async def test_process_unauthorized_without_jwt(self, async_client: AsyncClient):
        """Test that processing without JWT returns 401."""
        wav_bytes = _make_wav_bytes()
        files = {"file": ("test.wav", io.BytesIO(wav_bytes), "audio/wav")}

        response = await async_client.post("/api/ai/process", files=files)

        assert response.status_code == 401

    async def test_process_rejects_oversized_file(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that processing with file > 25 MB returns 413."""
        oversized_bytes = b"x" * (settings.ai_max_file_size_mb * 1024 * 1024 + 1)
        files = {"file": ("test.wav", io.BytesIO(oversized_bytes), "audio/wav")}

        response = await async_client.post(
            "/api/ai/process", headers=auth_headers, files=files
        )

        assert response.status_code == 413

    async def test_process_empty_file(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that processing with empty file returns 400."""
        files = {"file": ("test.wav", io.BytesIO(b""), "audio/wav")}

        response = await async_client.post(
            "/api/ai/process", headers=auth_headers, files=files
        )

        assert response.status_code == 400
