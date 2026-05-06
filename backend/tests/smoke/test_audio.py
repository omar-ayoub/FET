"""
Audio normalization smoke tests — FR-008.

Verifies valid WAV normalization, empty file rejection, oversized file
rejection, and unauthenticated request rejection.
"""

import httpx
import pytest


class TestAudioNormalization:
    """FR-008: Audio file normalization endpoint."""

    async def test_normalize_valid_wav_returns_audio_bytes(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-008: Uploading a valid WAV returns normalized audio bytes.
        """
        files = {"audio": ("sample_ar.wav", smoke_wav, "audio/wav")}
        resp = await smoke_client.post(
            "/api/audio/normalize",
            headers=employee_headers,
            files=files,
        )

        assert resp.status_code == 200, f"Normalization failed: {resp.text}"
        ct = resp.headers.get("content-type", "")
        assert ct in ("audio/wav", "application/octet-stream"), (
            f"Unexpected content-type: {ct}"
        )
        assert len(resp.content) > 0, "Response body is empty"

    async def test_normalize_empty_file_returns_400(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
    ):
        """
        FR-008: Uploading an empty file returns a client error (400/422).
        """
        files = {"audio": ("empty.wav", b"", "audio/wav")}
        resp = await smoke_client.post(
            "/api/audio/normalize",
            headers=employee_headers,
            files=files,
        )

        assert resp.status_code in (400, 422), f"Expected 4xx, got {resp.status_code}"

    async def test_normalize_oversized_file_returns_413(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
    ):
        """
        FR-008: Uploading a file exceeding 25 MB returns 413.
        """
        oversized = b"\x00" * (26 * 1024 * 1024)
        files = {"audio": ("big.wav", oversized, "audio/wav")}
        resp = await smoke_client.post(
            "/api/audio/normalize",
            headers=employee_headers,
            files=files,
        )

        assert resp.status_code == 413, f"Expected 413, got {resp.status_code}"

    async def test_normalize_without_jwt_returns_401(
        self,
        smoke_client: httpx.AsyncClient,
        smoke_wav: bytes,
    ):
        """
        FR-008: Uploading without Authorization header returns 401.
        """
        files = {"audio": ("sample_ar.wav", smoke_wav, "audio/wav")}
        resp = await smoke_client.post(
            "/api/audio/normalize",
            files=files,
        )

        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}"
