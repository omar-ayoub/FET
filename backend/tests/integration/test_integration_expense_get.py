"""Integration tests: get single expense endpoint"""

import hashlib
import secrets
from datetime import datetime, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.employee import Employee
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
async def test_get_expense_returns_401_without_key(async_client, db_session):
    response = await async_client.get("/api/integration/v1/expenses/some-uuid")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_expense_returns_422_on_malformed_uuid(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses/not-a-uuid",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_expense_returns_404_on_unknown_uuid(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses/550e8400-e29b-41d4-a716-446655440000",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_expense_returns_401_on_revoked_key(async_client, db_session, seeded_employee):
    raw = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw.encode()).hexdigest()

    api_key = IntegrationApiKey(
        label="revoked-key",
        key_hash=key_hash,
        key_prefix=raw[:8],
        created_by=seeded_employee.id,
        revoked_at=datetime.now(timezone.utc),
    )
    db_session.add(api_key)
    await db_session.commit()

    response = await async_client.get(
        "/api/integration/v1/expenses/550e8400-e29b-41d4-a716-446655440000",
        headers={"Authorization": f"Bearer {raw}"},
    )
    assert response.status_code == 401
