"""
Integration tests for health endpoint (FR-001, SC-002, FR-014).

Tests verify the health endpoint returns correct structured responses,
handles database connectivity issues, and meets performance requirements.
"""

import asyncio
import time
from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest

from app.main import app


class TestHealthEndpoint:
    """Test GET /health endpoint."""

    async def test_health_returns_200_when_db_is_connected(self, async_client):
        """
        Test GET /health returns 200 with healthy status when DB is connected.
        
        When the database is reachable, the endpoint should return HTTP 200
        with status="healthy" and database="connected".
        """
        response = await async_client.get("/health")
        
        assert response.status_code == 200
        
        data = response.json()
        
        assert "status" in data
        assert data["status"] == "healthy"
        
        assert "database" in data
        assert data["database"] == "connected"
        
        assert "version" in data
        assert isinstance(data["version"], str)
        
        assert "timestamp" in data
        assert isinstance(data["timestamp"], str)

    async def test_health_response_has_all_required_fields(self, async_client):
        """
        Test health response contains all 4 required fields.
        
        The response must include: status, database, version, and timestamp.
        """
        response = await async_client.get("/health")
        data = response.json()
        
        required_fields = ["status", "database", "version", "timestamp"]
        for field in required_fields:
            assert field in data, f"Missing field: {field}"

    async def test_health_status_value_is_valid(self, async_client):
        """
        Test health status field is one of the valid values.
        
        Status must be one of: "healthy", "degraded", or "unhealthy".
        """
        response = await async_client.get("/health")
        data = response.json()
        
        valid_statuses = ["healthy", "degraded", "unhealthy"]
        assert data["status"] in valid_statuses

    async def test_health_database_value_is_valid(self, async_client):
        """
        Test health database field is one of the valid values.
        
        Database status must be either "connected" or "disconnected".
        """
        response = await async_client.get("/health")
        data = response.json()
        
        valid_db_statuses = ["connected", "disconnected"]
        assert data["database"] in valid_db_statuses

    async def test_health_timestamp_is_iso8601(self, async_client):
        """
        Test health timestamp is valid ISO 8601 format.
        
        The timestamp should be parseable as an ISO 8601 datetime string.
        """
        response = await async_client.get("/health")
        data = response.json()
        
        timestamp_str = data["timestamp"]
        
        try:
            parsed_timestamp = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
            assert parsed_timestamp is not None
        except ValueError:
            pytest.fail(f"Timestamp is not valid ISO 8601: {timestamp_str}")

    async def test_health_version_is_non_empty_string(self, async_client):
        """
        Test health version is a non-empty string.
        
        The version field should match the application version from config.
        """
        response = await async_client.get("/health")
        data = response.json()
        
        assert isinstance(data["version"], str)
        assert len(data["version"]) > 0

    async def test_health_response_does_not_contain_sensitive_data(self, async_client):
        """
        Test health response does NOT contain sensitive internal data (FR-014).
        
        The response should exclude: pool stats, connection strings,
        database credentials, and other internal implementation details.
        """
        response = await async_client.get("/health")
        data = response.json()
        
        sensitive_keys = [
            "pool_size",
            "max_overflow",
            "connection_string",
            "database_url",
            "password",
            "username",
            "host",
            "port",
            "pool_stats",
            "query_latency",
        ]
        
        for key in sensitive_keys:
            assert key not in data, f"Sensitive key exposed: {key}"

    async def test_healthy_response_time_under_500ms(self, async_client):
        """
        Test health response time is < 500ms for healthy state (SC-002).
        
        When the database is connected and healthy, the endpoint should
        respond in less than 500 milliseconds.
        """
        start_time = time.time()
        response = await async_client.get("/health")
        elapsed_ms = (time.time() - start_time) * 1000
        
        assert response.status_code == 200
        assert elapsed_ms < 500, f"Response time {elapsed_ms}ms exceeds 500ms limit"

    async def test_health_returns_degraded_when_db_unreachable(self, async_client):
        """
        Test health returns degraded/disconnected when DB is unreachable.
        
        When database connection fails, the endpoint should return
        HTTP 200 with status="degraded" and database="disconnected".
        """
        with patch(
            "app.services.health.HealthService.check_db",
            return_value="disconnected"
        ):
            response = await async_client.get("/health")
            
            assert response.status_code == 200
            
            data = response.json()
            assert data["status"] == "degraded"
            assert data["database"] == "disconnected"

    async def test_health_returns_degraded_response_time_under_2s(self, async_client):
        """
        Test degraded response time is < 2s (SC-002).
        
        Even when the database is unreachable, the endpoint should
        respond in less than 2 seconds.
        """
        async def mock_check_db_slow():
            await asyncio.sleep(0.1)
            return "disconnected"
        
        with patch(
            "app.services.health.HealthService.check_db",
            side_effect=mock_check_db_slow
        ):
            start_time = time.time()
            response = await async_client.get("/health")
            elapsed_ms = (time.time() - start_time) * 1000
            
            assert response.status_code == 200
            assert elapsed_ms < 2000, f"Response time {elapsed_ms}ms exceeds 2000ms limit"

    async def test_health_endpoint_is_accessible(self, async_client):
        """
        Test health endpoint is accessible.
        
        The endpoint should return HTTP 200 and be reachable.
        """
        response = await async_client.get("/health")
        
        assert response.status_code == 200
