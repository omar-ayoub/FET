"""Integration tests: file serving endpoint"""

import pytest


@pytest.mark.asyncio
async def test_files_returns_400_on_malformed_token(async_client):
    response = await async_client.get("/api/integration/v1/files/not-a-valid-token")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_files_returns_403_on_tampered_token(async_client):
    response = await async_client.get(
        "/api/integration/v1/files/dGFtcGVyZWQ.tampered_signature"
    )
    assert response.status_code in (400, 403)


@pytest.mark.asyncio
async def test_files_returns_404_for_missing_file(async_client):
    from app.utils.signed_urls import generate_file_token
    from uuid import UUID

    token = generate_file_token(
        UUID("550e8400-e29b-41d4-a716-446655440000"),
        "audio",
        ttl_seconds=900,
    )
    response = await async_client.get(f"/api/integration/v1/files/{token}")
    assert response.status_code == 404
