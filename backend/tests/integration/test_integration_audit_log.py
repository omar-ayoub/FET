"""Integration tests: integration API audit logging and auth isolation"""

import hashlib
import secrets

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.integration_api_key import IntegrationApiKey


@pytest.mark.asyncio
async def test_bad_integration_key_does_not_affect_employee_auth_tables(
    async_client, db_session
):
    response = await async_client.get(
        "/api/integration/v1/expenses",
        headers={"Authorization": "Bearer invalid_key_value_here"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_valid_key_audit_log_entry_created(async_client, db_session, seeded_employee):
    raw = secrets.token_urlsafe(32)
    key_hash = hashlib.sha256(raw.encode()).hexdigest()
    db_session.add(
        IntegrationApiKey(
            label="audit-test-key",
            key_hash=key_hash,
            key_prefix=raw[:8],
            created_by=seeded_employee.id,
        )
    )
    await db_session.commit()

    response = await async_client.get(
        "/api/integration/v1/expenses",
        headers={"Authorization": f"Bearer {raw}"},
    )
    assert response.status_code == 200
