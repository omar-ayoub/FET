"""
AI pipeline smoke tests — FR-009, FR-010.

Opt-in only: skipped unless SMOKE_RUN_AI=true is set.
Verifies transcription and full pipeline (normalize + transcribe + extract).
"""

import os

import httpx
import pytest

pytestmark = pytest.mark.skipif(
    os.getenv("SMOKE_RUN_AI", "").lower() != "true",
    reason="SMOKE_RUN_AI not set — skipping AI smoke tests",
)


class TestAITranscription:
    """FR-009: AI transcription endpoint."""

    async def test_transcribe_returns_nonempty_arabic_text(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-009: POST /api/ai/transcribe returns non-empty transcription.
        """
        files = {"file": ("sample_ar.wav", smoke_wav, "audio/wav")}
        resp = await smoke_client.post(
            "/api/ai/transcribe",
            headers=employee_headers,
            files=files,
        )

        assert resp.status_code == 200, f"Transcription failed: {resp.text}"
        data = resp.json()
        transcription = data.get("transcription", "")
        assert len(transcription) > 0, "Transcription is empty"

    async def test_transcribe_without_jwt_returns_401(
        self,
        smoke_client: httpx.AsyncClient,
        smoke_wav: bytes,
    ):
        """
        FR-009: Transcription without auth returns 401.
        """
        files = {"file": ("sample_ar.wav", smoke_wav, "audio/wav")}
        resp = await smoke_client.post(
            "/api/ai/transcribe",
            files=files,
        )

        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}"


class TestAIFullPipeline:
    """FR-010: Full AI pipeline (normalize + transcribe + extract)."""

    async def test_process_returns_transcription_and_expense_with_amount_and_vendor(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-010: POST /api/ai/process returns transcription + expense with amount and vendor.
        """
        files = {"file": ("sample_ar.wav", smoke_wav, "audio/wav")}
        resp = await smoke_client.post(
            "/api/ai/process",
            headers=employee_headers,
            files=files,
        )

        assert resp.status_code == 200, f"Full pipeline failed: {resp.text}"
        data = resp.json()

        transcription = data.get("transcription", "")
        assert len(transcription) > 0, "Transcription is empty"

        expense = data.get("expense", {})
        assert expense.get("amount", 0) > 0, (
            f"Amount not positive: {expense.get('amount')}"
        )
        assert len(expense.get("vendor", "")) > 0, "Vendor is empty"

        assert data.get("extraction_error") is None, (
            f"Extraction error: {data.get('extraction_error')}"
        )
