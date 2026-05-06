"""Integration tests: admin integration key management"""

import pytest


@pytest.mark.asyncio
async def test_create_key_returns_401_without_admin_auth(async_client):
    response = await async_client.post(
        "/admin/integration/keys",
        json={"label": "test"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_list_keys_returns_401_without_admin_auth(async_client):
    response = await async_client.get("/admin/integration/keys")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_delete_key_returns_401_without_admin_auth(async_client):
    response = await async_client.delete("/admin/integration/keys/some-id")
    assert response.status_code == 401
