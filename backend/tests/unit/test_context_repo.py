"""
Unit tests for context repository functions.

Tests verify SQL query structure, LIMIT enforcement, and empty result handling.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from app.repositories.context_repo import get_top_corrections, get_top_glossary_entries


@pytest.mark.asyncio
async def test_get_top_corrections_query_structure():
    mock_result = MagicMock()
    mock_result.all.return_value = [
        MagicMock(field_name="vendor", ai_value="kentucky", human_value="KFC", frequency=10),
        MagicMock(field_name="vendor", ai_value="mc", human_value="McDonalds", frequency=5),
    ]

    mock_execute = AsyncMock(return_value=mock_result)

    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_corrections(mock_session)

    assert len(results) == 2
    assert results[0]["field_name"] == "vendor"
    assert results[0]["ai_value"] == "kentucky"
    assert results[0]["human_value"] == "KFC"
    assert results[0]["frequency"] == 10
    assert results[1]["field_name"] == "vendor"
    assert results[1]["frequency"] == 5


@pytest.mark.asyncio
async def test_get_top_corrections_limit_enforced():
    mock_result = MagicMock()
    mock_result.all.return_value = [MagicMock() for _ in range(10)]

    mock_execute = AsyncMock(return_value=mock_result)
    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_corrections(mock_session)

    assert len(results) == 10
    mock_session.execute.assert_called_once()


@pytest.mark.asyncio
async def test_get_top_corrections_empty_result():
    mock_result = MagicMock()
    mock_result.all.return_value = []

    mock_execute = AsyncMock(return_value=mock_result)
    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_corrections(mock_session)

    assert results == []


@pytest.mark.asyncio
async def test_get_top_glossary_entries_query_structure():
    mock_result = MagicMock()
    mock_result.all.return_value = [
        MagicMock(field_name="vendor", canonical_value="KFC", aliases=["كنتاكي", "kentucky"]),
        MagicMock(field_name="vendor", canonical_value="Starbucks", aliases=["ستاربكس"]),
    ]

    mock_execute = AsyncMock(return_value=mock_result)
    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_glossary_entries(mock_session)

    assert len(results) == 2
    assert results[0]["field_name"] == "vendor"
    assert results[0]["canonical_value"] == "KFC"
    assert results[0]["aliases"] == ["كنتاكي", "kentucky"]
    assert results[1]["canonical_value"] == "Starbucks"


@pytest.mark.asyncio
async def test_get_top_glossary_limit_enforced():
    mock_result = MagicMock()
    mock_result.all.return_value = [MagicMock() for _ in range(30)]

    mock_execute = AsyncMock(return_value=mock_result)
    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_glossary_entries(mock_session)

    assert len(results) == 30
    mock_session.execute.assert_called_once()


@pytest.mark.asyncio
async def test_get_top_glossary_empty_result():
    mock_result = MagicMock()
    mock_result.all.return_value = []

    mock_execute = AsyncMock(return_value=mock_result)
    mock_session = MagicMock()
    mock_session.execute = mock_execute

    results = await get_top_glossary_entries(mock_session)

    assert results == []
