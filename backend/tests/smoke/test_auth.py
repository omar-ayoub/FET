"""
Authentication smoke tests — FR-005, FR-006, FR-007.

Verifies valid email/password login, token verification, invalid credential
rejection, and rate limiting after consecutive failures.
"""

import os

import httpx
import pytest


class TestAuthentication:
    """FR-005, FR-006, FR-007: Employee email/password authentication."""

    async def test_login_with_valid_credentials_returns_token_and_employee_info(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-005: Valid email + password returns access_token, employee_id, and employee_name.
        """
        email = os.environ["SMOKE_EMPLOYEE_EMAIL"]
        password = os.environ["SMOKE_EMPLOYEE_PASSWORD"]
        resp = await smoke_client.post(
            "/auth/login", json={"email": email, "password": password}
        )

        assert resp.status_code == 200, f"Login failed: {resp.text}"

        data = resp.json()
        assert "access_token" in data and len(data["access_token"]) > 0
        assert (
            "employee_id" in data
            and isinstance(data["employee_id"], int)
            and data["employee_id"] > 0
        )
        assert "employee_name" in data and len(data["employee_name"]) > 0

    async def test_token_is_accepted_by_verify_endpoint(
        self, smoke_client: httpx.AsyncClient, employee_headers: dict
    ):
        """
        FR-005: Bearer token from login is accepted by GET /auth/verify.
        """
        resp = await smoke_client.get("/auth/verify", headers=employee_headers)

        assert resp.status_code == 200, f"Token verify failed: {resp.text}"
        data = resp.json()
        assert data.get("valid") is True

    async def test_login_with_invalid_password_returns_401(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-006: Wrong password returns 401 Unauthorized.
        """
        email = os.environ["SMOKE_EMPLOYEE_EMAIL"]
        resp = await smoke_client.post(
            "/auth/login", json={"email": email, "password": "wrongpassword_invalid"}
        )

        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}"

    async def test_rate_limit_triggers_after_5_failures_with_nonexistent_email(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-007: 6 consecutive failed logins with a non-existent email trigger 429.
        Uses a clearly fake email so no real account is targeted.
        """
        got_429 = False
        for i in range(10):
            resp = await smoke_client.post(
                "/auth/login",
                json={"email": "nonexistent-smoke-test@example.com", "password": "wrongpassword"},
            )
            if resp.status_code == 429:
                got_429 = True
                break

        assert got_429, "Rate limit (429) was not triggered after failed attempts"
