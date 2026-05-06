import json
import httpx
import pytest
from fastapi import HTTPException
from openai import APIError, RateLimitError
from unittest.mock import AsyncMock, MagicMock, patch

from app.services.ai_service import ALLOWED_CATEGORIES, build_extraction_prompt, estimate_tokens, extract, map_category, transcribe

_mock_request = httpx.Request("POST", "https://api.openai.com")
_mock_response_429 = httpx.Response(429, request=_mock_request)
_mock_rate_limit_error = RateLimitError("rate limit exceeded", response=_mock_response_429, body=None)
_mock_api_error = APIError("service error", _mock_request, body=None)


@pytest.mark.asyncio
async def test_transcribe_success():
    mock_response = AsyncMock()
    mock_response.text = "اشتريت غداء من كنتاكي"

    with patch("app.services.ai_service._openai_client") as mock_client:
        mock_client.audio.transcriptions.create = AsyncMock(return_value=mock_response)

        result = await transcribe(b"fake audio bytes", "test.wav")

        assert result == "اشتريت غداء من كنتاكي"
        call_kwargs = mock_client.audio.transcriptions.create.call_args
        assert call_kwargs.kwargs["model"] == "gpt-4o-mini-transcribe"
        assert call_kwargs.kwargs["file"] == ("test.wav", b"fake audio bytes")
        assert call_kwargs.kwargs["language"] == "ar"
        assert "prompt" in call_kwargs.kwargs


@pytest.mark.asyncio
async def test_transcribe_rate_limit_error():
    with patch("app.services.ai_service._openai_client") as mock_client:
        mock_client.audio.transcriptions.create = AsyncMock(side_effect=_mock_rate_limit_error)

        with pytest.raises(HTTPException) as exc_info:
            await transcribe(b"fake audio bytes", "test.wav")

        assert exc_info.value.status_code == 429
        assert "rate limit" in exc_info.value.detail.lower()


@pytest.mark.asyncio
async def test_transcribe_api_error():
    with patch("app.services.ai_service._openai_client") as mock_client:
        mock_client.audio.transcriptions.create = AsyncMock(side_effect=_mock_api_error)

        with pytest.raises(HTTPException) as exc_info:
            await transcribe(b"fake audio bytes", "test.wav")

        assert exc_info.value.status_code == 503
        assert "unavailable" in exc_info.value.detail.lower()


def test_map_category_exact_match():
    assert map_category("Food & Beverage") == "Food & Beverage"
    assert map_category("Transport") == "Transport"


def test_map_category_case_insensitive():
    assert map_category("food & beverage") == "Food & Beverage"
    assert map_category("transport") == "Transport"
    assert map_category("TRANSPORT") == "Transport"


def test_map_category_default():
    assert map_category("Unknown") == "Other"
    assert map_category("random category") == "Other"


@pytest.mark.asyncio
async def test_build_extraction_prompt_no_context():
    transcription = "اشتريت غداء من كنتاكي"
    messages = await build_extraction_prompt(transcription, [], [])

    assert len(messages) == 2
    assert messages[0]["role"] == "system"
    assert "expense extraction assistant" in messages[0]["content"].lower()
    assert "PAST CORRECTIONS" not in messages[0]["content"]
    assert "KNOWN ENTITIES" not in messages[0]["content"]
    assert messages[1]["role"] == "user"
    assert messages[1]["content"] == transcription


@pytest.mark.asyncio
async def test_build_extraction_prompt_with_corrections():
    transcription = "اشتريت غداء من كنتاكي"
    corrections = [{"field_name": "vendor", "ai_value": "kentucky", "human_value": "KFC", "frequency": 5}]
    messages = await build_extraction_prompt(transcription, corrections, [])

    assert "PAST CORRECTIONS" in messages[0]["content"]
    assert "kentucky" in messages[0]["content"]
    assert "KFC" in messages[0]["content"]
    assert "5 times" in messages[0]["content"]


@pytest.mark.asyncio
async def test_build_extraction_prompt_with_glossary():
    transcription = "اشتريت غداء من كنتاكي"
    glossary = [
        {
            "field_name": "vendor",
            "canonical_value": "KFC",
            "aliases": ["كنتاكي", "kentucky"],
        }
    ]
    messages = await build_extraction_prompt(transcription, [], glossary)

    assert "KNOWN ENTITIES" in messages[0]["content"]
    assert "KFC" in messages[0]["content"]
    assert "كنتاكي" in messages[0]["content"]


@pytest.mark.asyncio
async def test_extract_success():
    content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": null, "notes": null}'
    mock_message = MagicMock()
    mock_message.content = content
    mock_choice = MagicMock()
    mock_choice.message = mock_message
    mock_response = AsyncMock()
    mock_response.choices = [mock_choice]

    with patch("app.services.ai_service._openai_client") as mock_client, \
         patch("app.repositories.context_repo.get_top_corrections", new=AsyncMock(return_value=[])), \
         patch("app.repositories.context_repo.get_top_glossary_entries", new=AsyncMock(return_value=[])):
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        result = await extract("اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه", None)

        assert result.amount == 35.0
        assert result.vendor == "KFC"
        assert result.category == "Food & Beverage"
        assert result.project is None
        assert result.notes is None


@pytest.mark.asyncio
async def test_extract_retry_on_missing_fields():
    first_content = '{"amount": 35.0}'
    first_message = MagicMock()
    first_message.content = first_content
    first_choice = MagicMock()
    first_choice.message = first_message
    first_response = AsyncMock()
    first_response.choices = [first_choice]

    second_content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": null, "notes": null}'
    second_message = MagicMock()
    second_message.content = second_content
    second_choice = MagicMock()
    second_choice.message = second_message
    second_response = AsyncMock()
    second_response.choices = [second_choice]

    with patch("app.services.ai_service._openai_client") as mock_client, \
         patch("app.repositories.context_repo.get_top_corrections", new=AsyncMock(return_value=[])), \
         patch("app.repositories.context_repo.get_top_glossary_entries", new=AsyncMock(return_value=[])):
        mock_client.chat.completions.create = AsyncMock(side_effect=[first_response, second_response])

        result = await extract("اشتريت غداء", None)

        assert mock_client.chat.completions.create.call_count == 2
        assert result.amount == 35.0
        assert result.vendor == "KFC"


@pytest.mark.asyncio
async def test_extract_422_after_double_failure():
    content = '{"amount": 35.0}'
    mock_message = MagicMock()
    mock_message.content = content
    mock_choice = MagicMock()
    mock_choice.message = mock_message
    mock_response = AsyncMock()
    mock_response.choices = [mock_choice]

    with patch("app.services.ai_service._openai_client") as mock_client, \
         patch("app.repositories.context_repo.get_top_corrections", new=AsyncMock(return_value=[])), \
         patch("app.repositories.context_repo.get_top_glossary_entries", new=AsyncMock(return_value=[])):
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with pytest.raises(HTTPException) as exc_info:
            await extract("اشتريت غداء", None)

        assert exc_info.value.status_code == 422
        assert "missing required fields" in exc_info.value.detail.lower()


@pytest.mark.asyncio
async def test_extract_category_mapping():
    content = '{"amount": 35.0, "vendor": "KFC", "category": "unknown category", "project": null, "notes": null}'
    mock_message = MagicMock()
    mock_message.content = content
    mock_choice = MagicMock()
    mock_choice.message = mock_message
    mock_response = AsyncMock()
    mock_response.choices = [mock_choice]

    with patch("app.services.ai_service._openai_client") as mock_client, \
         patch("app.repositories.context_repo.get_top_corrections", new=AsyncMock(return_value=[])), \
         patch("app.repositories.context_repo.get_top_glossary_entries", new=AsyncMock(return_value=[])):
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        result = await extract("اشتريت غداء", None)

        assert result.category == "Other"


@pytest.mark.asyncio
async def test_token_budget_never_exceeded():
    corrections = [
        {"field_name": "vendor", "ai_value": f"vendor_{i}", "human_value": f"Vendor {i}", "frequency": i}
        for i in range(1, 100)
    ]
    glossary = [
        {
            "field_name": "vendor",
            "canonical_value": f"Canonical {i}",
            "aliases": [f"alias_{i}", f"alt_{i}"],
        }
        for i in range(1, 100)
    ]

    messages = await build_extraction_prompt("test transcription", corrections, glossary)

    system_content = messages[0]["content"]

    corrections_tokens = 0
    glossary_tokens = 0

    if "PAST CORRECTIONS" in system_content:
        start = system_content.find("PAST CORRECTIONS")
        end = system_content.find("KNOWN ENTITIES") if "KNOWN ENTITIES" in system_content else len(system_content)
        corrections_section = system_content[start:end]
        corrections_tokens = estimate_tokens(corrections_section)

    if "KNOWN ENTITIES" in system_content:
        start = system_content.find("KNOWN ENTITIES")
        glossary_section = system_content[start:]
        glossary_tokens = estimate_tokens(glossary_section)

    total_tokens = corrections_tokens + glossary_tokens

    assert total_tokens <= 1600, f"Token budget exceeded: {total_tokens} > 1600"


@pytest.mark.asyncio
async def test_token_budget_truncates_lowest_frequency():
    corrections = [
        {"field_name": "vendor", "ai_value": "kentucky", "human_value": "KFC", "frequency": 50},
        {"field_name": "vendor", "ai_value": "mc", "human_value": "McDonalds", "frequency": 5},
        {"field_name": "vendor", "ai_value": "sb", "human_value": "Starbucks", "frequency": 1},
    ]
    glossary = []

    messages = await build_extraction_prompt("test", corrections, glossary)
    system_content = messages[0]["content"]

    assert "kentucky" in system_content
    assert "KFC" in system_content
    assert "50 times" in system_content


@pytest.mark.asyncio
async def test_token_budget_empty_inputs_valid():
    messages = await build_extraction_prompt("اشتريت غداء", [], [])

    assert len(messages) == 2
    assert messages[0]["role"] == "system"
    assert "PAST CORRECTIONS" not in messages[0]["content"]
    assert "KNOWN ENTITIES" not in messages[0]["content"]
    assert "expense extraction assistant" in messages[0]["content"].lower()
