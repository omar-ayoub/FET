"""
Integration tests for audio normalization happy path (User Story 1).

Tests verify that POST /api/audio/normalize correctly processes valid audio files,
returns properly formatted WAV responses, and cleans up temporary files.
"""

import io
import os
import struct
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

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
    """Create a valid JWT token for the test employee."""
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
    buf.write(struct.pack("<H", 1))   # PCM
    buf.write(struct.pack("<H", 1))   # mono
    buf.write(struct.pack("<I", 16000))  # sample rate
    buf.write(struct.pack("<I", 32000))  # byte rate
    buf.write(struct.pack("<H", 2))   # block align
    buf.write(struct.pack("<H", 16))  # bits per sample
    buf.write(b"data")
    buf.write(struct.pack("<I", 0))
    return buf.getvalue()


@pytest.fixture
def sample_webm_audio():
    """Create a minimal WebM audio file for testing."""
    return io.BytesIO(b"\x1aE\xdf\xa3" + b"\x00" * 64)


@pytest.fixture
def sample_mp3_audio():
    """Create a minimal MP3 audio file for testing."""
    return io.BytesIO(bytes.fromhex("4944330300000000" "00000000" "00000000"))


class TestAudioNormalizeHappyPath:
    """Tests for happy path audio normalization."""

    async def test_normalize_webm_returns_wav(
        self, async_client: AsyncClient, auth_headers, sample_webm_audio
    ):
        """Test that uploading a WebM file returns a valid WAV file."""
        wav_bytes = _make_wav_bytes()

        async def fake_convert(input_path, output_path):
            with open(output_path, "wb") as f:
                f.write(wav_bytes)

        files = {"audio": ("test.webm", sample_webm_audio, "audio/webm")}

        with patch.object(NormalizationService, "validate_stream", new_callable=AsyncMock):
            with patch.object(NormalizationService, "convert_to_wav", side_effect=fake_convert):
                response = await async_client.post(
                    "/api/audio/normalize", headers=auth_headers, files=files
                )

        assert response.status_code == 200
        assert response.headers["content-type"] == "audio/wav"
        assert 'attachment; filename="normalized.wav"' in response.headers.get(
            "content-disposition", ""
        )

        content = response.content
        assert content[:4] == b"RIFF"
        assert content[8:12] == b"WAVE"
        assert content[22:24] == struct.pack("<H", 1)     # mono
        assert content[24:28] == struct.pack("<I", 16000) # 16kHz

    async def test_normalize_mp3_returns_wav(
        self, async_client: AsyncClient, auth_headers, sample_mp3_audio
    ):
        """Test that uploading an MP3 file returns a valid WAV file."""
        wav_bytes = _make_wav_bytes()

        async def fake_convert(input_path, output_path):
            with open(output_path, "wb") as f:
                f.write(wav_bytes)

        files = {"audio": ("test.mp3", sample_mp3_audio, "audio/mpeg")}

        with patch.object(NormalizationService, "validate_stream", new_callable=AsyncMock):
            with patch.object(NormalizationService, "convert_to_wav", side_effect=fake_convert):
                response = await async_client.post(
                    "/api/audio/normalize", headers=auth_headers, files=files
                )

        assert response.status_code == 200
        assert response.headers["content-type"] == "audio/wav"
        assert 'attachment; filename="normalized.wav"' in response.headers.get(
            "content-disposition", ""
        )

    async def test_content_disposition_header_present(
        self, async_client: AsyncClient, auth_headers, sample_webm_audio
    ):
        """Test that Content-Disposition header is correctly set."""
        wav_bytes = _make_wav_bytes()

        async def fake_convert(input_path, output_path):
            with open(output_path, "wb") as f:
                f.write(wav_bytes)

        files = {"audio": ("test.webm", sample_webm_audio, "audio/webm")}

        with patch.object(NormalizationService, "validate_stream", new_callable=AsyncMock):
            with patch.object(NormalizationService, "convert_to_wav", side_effect=fake_convert):
                response = await async_client.post(
                    "/api/audio/normalize", headers=auth_headers, files=files
                )

        assert "content-disposition" in response.headers
        assert response.headers["content-disposition"] == 'attachment; filename="normalized.wav"'

    async def test_temp_files_cleaned_up(
        self, async_client: AsyncClient, auth_headers, sample_webm_audio
    ):
        """Test that temporary files are cleaned up after request completes."""
        wav_bytes = _make_wav_bytes()

        async def fake_convert(input_path, output_path):
            with open(output_path, "wb") as f:
                f.write(wav_bytes)

        temp_files_before = set()
        if os.path.exists("/tmp"):
            temp_files_before = {
                f for f in os.listdir("/tmp") if f.endswith((".audio", ".wav"))
            }

        files = {"audio": ("test.webm", sample_webm_audio, "audio/webm")}

        with patch.object(NormalizationService, "validate_stream", new_callable=AsyncMock):
            with patch.object(NormalizationService, "convert_to_wav", side_effect=fake_convert):
                response = await async_client.post(
                    "/api/audio/normalize", headers=auth_headers, files=files
                )

        assert response.status_code == 200

        if os.path.exists("/tmp"):
            temp_files_after = {
                f for f in os.listdir("/tmp") if f.endswith((".audio", ".wav"))
            }
            leaked = temp_files_after - temp_files_before
            assert len(leaked) == 0, f"Temp files leaked: {leaked}"
