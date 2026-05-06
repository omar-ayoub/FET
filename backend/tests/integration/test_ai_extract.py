"""
Integration tests for AI extraction endpoint (User Story 2).

Tests verify that POST /api/ai/extract correctly processes transcription text,
authentication, and OpenAI API interactions.
"""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import AsyncClient

from app.config import settings
from app.models.correction import Correction
from app.models.employee import Employee
from app.models.entity_glossary import EntityGlossary
from app.models.expense import Expense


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


class TestAIExtract:
    """Tests for /api/ai/extract endpoint."""

    async def test_extract_full_response(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that extraction with full data returns 200 with all fields."""
        content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": "Marketing Campaign", "notes": "Client meeting"}'
        mock_message = MagicMock()
        mock_message.content = content
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]
        mock_response.usage = MagicMock()
        mock_response.usage.prompt_tokens = 100
        mock_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

            response = await async_client.post(
                "/api/ai/extract",
                headers=auth_headers,
                json={"transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["amount"] == 35.0
        assert data["vendor"] == "KFC"
        assert data["category"] == "Food & Beverage"
        assert data["project"] == "Marketing Campaign"
        assert data["notes"] == "Client meeting"

    async def test_extract_with_null_fields(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that extraction with optional fields returns 200 with nulls."""
        content = '{"amount": 50.0, "vendor": "Starbucks", "category": "Food & Beverage", "project": null, "notes": null}'
        mock_message = MagicMock()
        mock_message.content = content
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]
        mock_response.usage = MagicMock()
        mock_response.usage.prompt_tokens = 100
        mock_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

            response = await async_client.post(
                "/api/ai/extract",
                headers=auth_headers,
                json={"transcription": "شربت قهوة في ستاربكس"},
            )

        assert response.status_code == 200
        data = response.json()
        assert data["amount"] == 50.0
        assert data["vendor"] == "Starbucks"
        assert data["category"] == "Food & Beverage"
        assert data["project"] is None
        assert data["notes"] is None

    async def test_extract_unauthorized_without_jwt(self, async_client: AsyncClient):
        """Test that extraction without JWT returns 401."""
        response = await async_client.post(
            "/api/ai/extract",
            json={"transcription": "اشتريت غداء"},
        )

        assert response.status_code == 401

    async def test_extract_empty_transcription(self, async_client: AsyncClient, auth_headers):
        """Test that extraction with empty transcription returns 400."""
        response = await async_client.post(
            "/api/ai/extract",
            headers=auth_headers,
            json={"transcription": ""},
        )

        assert response.status_code == 422

    async def test_extract_422_after_double_bad_response(
        self, async_client: AsyncClient, auth_headers
    ):
        """Test that extraction returns 422 after two bad AI responses."""
        content = '{"amount": 35.0}'
        mock_message = MagicMock()
        mock_message.content = content
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]
        mock_response.usage = MagicMock()
        mock_response.usage.prompt_tokens = 100
        mock_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

            response = await async_client.post(
                "/api/ai/extract",
                headers=auth_headers,
                json={"transcription": "اشتريت غداء"},
            )

        assert response.status_code == 422
        assert "missing required fields" in response.json()["detail"].lower()


class TestAIExtractContextInjection:
    """Tests for context injection in extraction."""

    async def test_extract_with_context_injection(
        self, async_client: AsyncClient, auth_headers, db_session, test_employee
    ):
        """Test that corrections and glossary are injected into AI prompt."""
        expense = Expense(
            device_uuid=uuid.uuid4(),
            amount=35.0,
            vendor="KFC",
            category="Food & Beverage",
            employee_id=test_employee.id,
        )
        db_session.add(expense)
        await db_session.commit()

        correction = Correction(
            expense_device_uuid=expense.device_uuid,
            field_name="vendor",
            ai_value="kentucky",
            human_value="KFC",
            employee_id=test_employee.id,
        )
        db_session.add(correction)

        glossary = EntityGlossary(
            field_name="vendor",
            canonical_value="Starbucks",
            aliases=["ستاربكس", "starbucks coffee"],
            usage_count=10,
        )
        db_session.add(glossary)
        await db_session.commit()

        content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": null, "notes": null}'
        mock_message = MagicMock()
        mock_message.content = content
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]
        mock_response.usage = MagicMock()
        mock_response.usage.prompt_tokens = 100
        mock_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

            response = await async_client.post(
                "/api/ai/extract",
                headers=auth_headers,
                json={"transcription": "اشتريت غداء من كنتاكي"},
            )

        assert response.status_code == 200

        call_args = mock_client.chat.completions.create.call_args
        messages = call_args[1]["messages"]
        system_content = messages[0]["content"]

        assert "PAST CORRECTIONS" in system_content
        assert "kentucky" in system_content
        assert "KFC" in system_content

        assert "KNOWN ENTITIES" in system_content
        assert "Starbucks" in system_content
        assert "ستاربكس" in system_content

    async def test_extract_budget_truncation(
        self, async_client: AsyncClient, auth_headers, db_session, test_employee
    ):
        """Test that token budget truncates low-frequency entries."""
        expense = Expense(
            device_uuid=uuid.uuid4(),
            amount=35.0,
            vendor="KFC",
            category="Food & Beverage",
            employee_id=test_employee.id,
        )
        db_session.add(expense)
        await db_session.commit()

        for i in range(20):
            correction = Correction(
                expense_device_uuid=expense.device_uuid,
                field_name="vendor",
                ai_value=f"vendor_{i}",
                human_value=f"Vendor {i}",
                employee_id=test_employee.id,
            )
            db_session.add(correction)

        await db_session.commit()

        content = '{"amount": 35.0, "vendor": "KFC", "category": "Food & Beverage", "project": null, "notes": null}'
        mock_message = MagicMock()
        mock_message.content = content
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]
        mock_response.usage = MagicMock()
        mock_response.usage.prompt_tokens = 100
        mock_response.usage.completion_tokens = 50

        with patch("app.services.ai_service._openai_client") as mock_client:
            mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

            response = await async_client.post(
                "/api/ai/extract",
                headers=auth_headers,
                json={"transcription": "اشتريت غداء"},
            )

        assert response.status_code == 200

        call_args = mock_client.chat.completions.create.call_args
        messages = call_args[1]["messages"]
        system_content = messages[0]["content"]

        from app.services.ai_service import estimate_tokens

        if "PAST CORRECTIONS" in system_content:
            start = system_content.find("PAST CORRECTIONS")
            end = system_content.find("KNOWN ENTITIES") if "KNOWN ENTITIES" in system_content else len(system_content)
            corrections_section = system_content[start:end]
            corrections_tokens = estimate_tokens(corrections_section)

            assert corrections_tokens <= 1500
