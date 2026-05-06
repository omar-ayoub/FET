"""Unit tests for AI token usage tracking.

Tests cover:
- ai_pricing.py: cost calculation for both models
- usage_repo.py: log_usage writes correct records
- ai_service.py: transcribe() and extract() capture and log real API usage
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from types import SimpleNamespace

from app.ai_pricing import AIModel, PRICING, calculate_cost
from app.repositories.usage_repo import log_usage, get_usage_by_employee, get_usage_summary


# ── Pricing unit tests ────────────────────────────────────────────────────────

class TestAIPricing:
    def test_all_models_have_pricing(self):
        for model in AIModel:
            assert model in PRICING, f"No pricing entry for {model.value}"

    def test_transcription_cost(self):
        # 600 audio tokens (≈ 1 min) @ $3.00/1M = $0.0018
        cost = calculate_cost(AIModel.GPT4O_MINI_TRANSCRIBE, input_tokens=600, output_tokens=0)
        assert abs(cost - 0.0018) < 1e-8

    def test_extraction_cost_input_only(self):
        # 1000 input tokens @ $0.15/1M = $0.00015
        cost = calculate_cost(AIModel.GPT4O_MINI, input_tokens=1000, output_tokens=0)
        assert abs(cost - 0.00015) < 1e-8

    def test_extraction_cost_input_and_output(self):
        # 1000 input @ $0.15/1M + 200 output @ $0.60/1M = $0.00015 + $0.00012 = $0.00027
        cost = calculate_cost(AIModel.GPT4O_MINI, input_tokens=1000, output_tokens=200)
        assert abs(cost - 0.00027) < 1e-8

    def test_unknown_model_returns_zero(self):
        # Should not raise; returns 0 if model not in PRICING
        cost = calculate_cost("nonexistent-model", input_tokens=1000, output_tokens=0)  # type: ignore[arg-type]
        assert cost == 0.0

    def test_zero_tokens_returns_zero_cost(self):
        cost = calculate_cost(AIModel.GPT4O_MINI, input_tokens=0, output_tokens=0)
        assert cost == 0.0

    def test_transcription_has_no_output_charge(self):
        # Output price for transcription model should be 0
        assert PRICING[AIModel.GPT4O_MINI_TRANSCRIBE].output_usd_per_token == 0.0


# ── Repository unit tests ─────────────────────────────────────────────────────

@pytest.mark.asyncio
class TestUsageRepo:
    async def test_log_usage_creates_record(self):
        """log_usage should add and flush a record with correct computed fields."""
        db = AsyncMock()
        db.add = MagicMock()
        db.flush = AsyncMock()

        record = await log_usage(
            db,
            employee_id=42,
            model=AIModel.GPT4O_MINI,
            operation="extraction",
            input_tokens=800,
            output_tokens=150,
        )

        db.add.assert_called_once_with(record)
        db.flush.assert_called_once()

        assert record.employee_id == 42
        assert record.model == "gpt-4o-mini"
        assert record.operation == "extraction"
        assert record.input_tokens == 800
        assert record.output_tokens == 150
        assert record.total_tokens == 950
        expected_cost = calculate_cost(AIModel.GPT4O_MINI, 800, 150)
        assert abs(record.estimated_cost_usd - expected_cost) < 1e-10

    async def test_log_usage_nullable_employee(self):
        """employee_id=None is valid (e.g., anonymous or background task)."""
        db = AsyncMock()
        db.add = MagicMock()
        db.flush = AsyncMock()

        record = await log_usage(
            db,
            employee_id=None,
            model=AIModel.GPT4O_MINI_TRANSCRIBE,
            operation="transcription",
            input_tokens=600,
            output_tokens=0,
        )

        assert record.employee_id is None
        assert record.total_tokens == 600

    async def test_log_usage_swallows_db_error(self):
        """A DB failure in log_usage should not propagate — it's a background concern."""
        db = AsyncMock()
        db.add = MagicMock()
        db.flush = AsyncMock(side_effect=Exception("DB unavailable"))
        db.rollback = AsyncMock()

        # Should not raise
        await log_usage(
            db,
            employee_id=1,
            model=AIModel.GPT4O_MINI,
            operation="extraction",
            input_tokens=100,
            output_tokens=50,
        )
        db.rollback.assert_called_once()

    async def test_log_transcription_usage_cost(self):
        """Transcription: 600 tokens @ $3.00/1M = $0.0018."""
        db = AsyncMock()
        db.add = MagicMock()
        db.flush = AsyncMock()

        record = await log_usage(
            db,
            employee_id=1,
            model=AIModel.GPT4O_MINI_TRANSCRIBE,
            operation="transcription",
            input_tokens=600,
            output_tokens=0,
        )

        assert abs(record.estimated_cost_usd - 0.0018) < 1e-8


# ── ai_service integration tests (mocked OpenAI) ─────────────────────────────

@pytest.mark.asyncio
class TestAIServiceUsageCapture:
    async def test_transcribe_captures_usage_tokens(self):
        """transcribe() should call log_usage with actual tokens from API response."""
        fake_usage = SimpleNamespace(input_tokens=480, output_tokens=60)
        fake_response = SimpleNamespace(text="اشتريت ورق", usage=fake_usage)

        db = AsyncMock()
        db.add = MagicMock()
        db.flush = AsyncMock()

        with patch("app.services.ai_service._openai_client") as mock_client, \
             patch("app.repositories.usage_repo.log_usage", new_callable=AsyncMock) as mock_log:

            mock_client.audio.transcriptions.create = AsyncMock(return_value=fake_response)

            from app.services.ai_service import transcribe
            result = await transcribe(b"audio", "test.wav", employee_id=7, db=db)

        assert result == "اشتريت ورق"
        mock_log.assert_called_once()
        call_kwargs = mock_log.call_args.kwargs
        assert call_kwargs["employee_id"] == 7
        assert call_kwargs["model"] == AIModel.GPT4O_MINI_TRANSCRIBE
        assert call_kwargs["operation"] == "transcription"
        assert call_kwargs["input_tokens"] == 480
        assert call_kwargs["output_tokens"] == 60

    async def test_transcribe_handles_missing_usage_gracefully(self):
        """If the API doesn't return usage (older SDK), transcribe should still work."""
        fake_response = SimpleNamespace(text="نص تجريبي", usage=None)

        db = AsyncMock()

        with patch("app.services.ai_service._openai_client") as mock_client, \
             patch("app.repositories.usage_repo.log_usage", new_callable=AsyncMock) as mock_log:

            mock_client.audio.transcriptions.create = AsyncMock(return_value=fake_response)

            from app.services.ai_service import transcribe
            result = await transcribe(b"audio", "test.wav", employee_id=7, db=db)

        assert result == "نص تجريبي"
        # Should still log with 0 tokens
        mock_log.assert_called_once()
        call_kwargs = mock_log.call_args.kwargs
        assert call_kwargs["input_tokens"] == 0
        assert call_kwargs["output_tokens"] == 0

    async def test_extract_captures_usage_tokens(self):
        """extract() should log usage for both first attempt and retry."""
        fake_usage = SimpleNamespace(prompt_tokens=750, completion_tokens=80, total_tokens=830)
        fake_response = MagicMock()
        fake_response.choices[0].message.content = '{"amount": 500, "category": "Supplies"}'
        fake_response.usage = fake_usage

        db = AsyncMock()

        with patch("app.services.ai_service._openai_client") as mock_client, \
             patch("app.repositories.usage_repo.log_usage", new_callable=AsyncMock) as mock_log, \
             patch("app.repositories.context_repo.get_top_corrections", new_callable=AsyncMock, return_value=[]), \
             patch("app.repositories.context_repo.get_top_glossary_entries", new_callable=AsyncMock, return_value=[]):

            mock_client.chat.completions.create = AsyncMock(return_value=fake_response)

            from app.services.ai_service import extract
            result = await extract("اشتريت ورق بخمسمية", db, employee_id=3)

        assert result.amount == 500.0
        mock_log.assert_called_once()
        call_kwargs = mock_log.call_args.kwargs
        assert call_kwargs["employee_id"] == 3
        assert call_kwargs["model"] == AIModel.GPT4O_MINI
        assert call_kwargs["operation"] == "extraction"
        assert call_kwargs["input_tokens"] == 750
        assert call_kwargs["output_tokens"] == 80

    async def test_extract_logs_retry_as_separate_operation(self):
        """When extract() retries, the retry call should be logged as 'extraction_retry'."""
        # First response missing required 'amount' → triggers retry
        usage_first = SimpleNamespace(prompt_tokens=600, completion_tokens=50, total_tokens=650)
        response_first = MagicMock()
        response_first.choices[0].message.content = '{"category": "Supplies"}'  # missing amount
        response_first.usage = usage_first

        # Retry response has all required fields
        usage_retry = SimpleNamespace(prompt_tokens=700, completion_tokens=60, total_tokens=760)
        response_retry = MagicMock()
        response_retry.choices[0].message.content = '{"amount": 300, "category": "Supplies"}'
        response_retry.usage = usage_retry

        db = AsyncMock()

        with patch("app.services.ai_service._openai_client") as mock_client, \
             patch("app.repositories.usage_repo.log_usage", new_callable=AsyncMock) as mock_log, \
             patch("app.repositories.context_repo.get_top_corrections", new_callable=AsyncMock, return_value=[]), \
             patch("app.repositories.context_repo.get_top_glossary_entries", new_callable=AsyncMock, return_value=[]):

            mock_client.chat.completions.create = AsyncMock(
                side_effect=[response_first, response_retry]
            )

            from app.services.ai_service import extract
            result = await extract("دفعت تلاتمية جنيه", db, employee_id=5)

        assert result.amount == 300.0
        assert mock_log.call_count == 2

        first_call = mock_log.call_args_list[0].kwargs
        assert first_call["operation"] == "extraction"
        assert first_call["input_tokens"] == 600

        retry_call = mock_log.call_args_list[1].kwargs
        assert retry_call["operation"] == "extraction_retry"
        assert retry_call["input_tokens"] == 700
