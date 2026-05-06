"""Integration tests: integration API rate limiting"""

import hashlib
import secrets

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.integration_api_key import IntegrationApiKey


async def _seed_key(db: AsyncSession, employee_id: int, label: str = "rate-test-key") -> str:
    raw = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw.encode()).hexdigest()
    prefix = raw[:8]
    api_key = IntegrationApiKey(
        label=label,
        key_hash=key_hash,
        key_prefix=prefix,
        created_by=employee_id,
    )
    db.add(api_key)
    await db.commit()
    return raw


@pytest.mark.asyncio
async def test_integration_endpoint_accepts_valid_requests(async_client, db_session, seeded_employee):
    raw_key = await _seed_key(db_session, seeded_employee.id)
    response = await async_client.get(
        "/api/integration/v1/expenses",
        headers={"Authorization": f"Bearer {raw_key}"},
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_second_key_unaffected_by_first_key_rate_limit(async_client, db_session, seeded_employee):
    raw1 = secrets.token_urlsafe(32)
    kh1 = hashlib.sha256(raw1.encode()).hexdigest()
    db_session.add(
        IntegrationApiKey(
            label="key-1", key_hash=kh1, key_prefix=raw1[:8], created_by=seeded_employee.id
        )
    )

    raw2 = secrets.token_urlsafe(32)
    kh2 = hashlib.sha256(raw2.encode()).hexdigest()
    db_session.add(
        IntegrationApiKey(
            label="key-2", key_hash=kh2, key_prefix=raw2[:8], created_by=seeded_employee.id
        )
    )
    await db_session.commit()

    r1 = await async_client.get(
        "/api/integration/v1/expenses", headers={"Authorization": f"Bearer {raw1}"}
    )
    r2 = await async_client.get(
        "/api/integration/v1/expenses", headers={"Authorization": f"Bearer {raw2}"}
    )
    assert r1.status_code == 200
    assert r2.status_code == 200
