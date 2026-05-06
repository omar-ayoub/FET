"""Integration tests: list expenses endpoint"""

import hashlib
import secrets

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.integration_api_key import IntegrationApiKey


async def _seed_key(db: AsyncSession, employee_id: int) -> str:
    raw = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw.encode()).hexdigest()
    prefix = raw[:8]
    api_key = IntegrationApiKey(
        label="test-key",
        key_hash=key_hash,
        key_prefix=prefix,
        created_by=employee_id,
    )
    db.add(api_key)
    await db.commit()
    return raw


@pytest.mark.asyncio
async def test_list_expenses_returns_401_without_key(async_client, db_session):
    response = await async_client.get("/api/integration/v1/expenses")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_list_expenses_returns_401_with_invalid_key(async_client, db_session):
    response = await async_client.get(
        "/api/integration/v1/expenses",
        headers={"Authorization": "Bearer invalid_key_12345"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_list_expenses_returns_empty_list(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "next_cursor" in data
    assert "total" in data
    assert isinstance(data["items"], list)


@pytest.mark.asyncio
async def test_list_expenses_rejects_bad_page_size(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses?page_size=0",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 422

    response = await async_client.get(
        "/api/integration/v1/expenses?page_size=201",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_list_expenses_rejects_bad_cursor(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses?cursor=invalid_cursor",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_list_expenses_rejects_bad_since(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses?since=not-a-date",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 422
