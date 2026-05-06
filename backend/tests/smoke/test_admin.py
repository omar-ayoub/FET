"""
Admin smoke tests — FR-015, FR-016, FR-017, FR-018.

Verifies admin login, rejection, employee list, config, system health,
and duplicate employee prevention.
"""

import os

import httpx
import pytest


class TestAdminAuth:
    """FR-015, FR-016: Admin authentication."""

    async def test_admin_login_returns_token(self, smoke_client: httpx.AsyncClient):
        """
        FR-015: Valid admin email + password returns access_token.
        """
        email = os.environ["SMOKE_ADMIN_EMAIL"]
        password = os.environ["SMOKE_ADMIN_PASSWORD"]
        resp = await smoke_client.post(
            "/admin/auth/login",
            json={"email": email, "password": password},
        )

        assert resp.status_code == 200, f"Admin login failed: {resp.text}"
        data = resp.json()
        assert "access_token" in data and len(data["access_token"]) > 0

    async def test_admin_login_wrong_password_returns_401(
        self, smoke_client: httpx.AsyncClient
    ):
        """
        FR-016: Wrong password returns 401.
        """
        email = os.environ["SMOKE_ADMIN_EMAIL"]
        resp = await smoke_client.post(
            "/admin/auth/login",
            json={"email": email, "password": "wrongpassword_invalid"},
        )

        assert resp.status_code == 401, f"Expected 401, got {resp.status_code}"


class TestAdminEndpoints:
    """FR-017: Admin read endpoints."""

    async def test_admin_employees_list_is_nonempty(
        self,
        smoke_client: httpx.AsyncClient,
        admin_headers: dict,
    ):
        """
        FR-017: GET /admin/employees returns a non-empty list.
        """
        resp = await smoke_client.get(
            "/admin/employees",
            headers=admin_headers,
        )

        assert resp.status_code == 200, f"Employees list failed: {resp.text}"
        data = resp.json()
        items = data if isinstance(data, list) else data.get("employees", [])
        assert len(items) >= 1, "Employee list is empty"

    async def test_admin_config_returns_data(
        self,
        smoke_client: httpx.AsyncClient,
        admin_headers: dict,
    ):
        """
        FR-017: GET /admin/config returns non-empty data.
        """
        resp = await smoke_client.get(
            "/admin/config",
            headers=admin_headers,
        )

        assert resp.status_code == 200, f"Config endpoint failed: {resp.text}"
        data = resp.json()
        assert data is not None and len(str(data)) > 0, "Config response is empty"

    async def test_admin_system_health_returns_200(
        self,
        smoke_client: httpx.AsyncClient,
        admin_headers: dict,
    ):
        """
        FR-017: GET /admin/system/health returns 200.
        """
        resp = await smoke_client.get(
            "/admin/system/health",
            headers=admin_headers,
        )

        assert resp.status_code == 200, f"System health failed: {resp.text}"


class TestAdminDuplicateEmployee:
    """FR-018: Duplicate employee email prevention."""

    async def test_create_duplicate_employee_returns_409(
        self,
        smoke_client: httpx.AsyncClient,
        admin_headers: dict,
    ):
        """
        FR-018: Creating an employee with an existing email returns 409.
        """
        email = os.environ["SMOKE_EMPLOYEE_EMAIL"]
        resp = await smoke_client.post(
            "/admin/employees",
            headers=admin_headers,
            json={"name": "Smoke Duplicate", "email": email},
        )

        assert resp.status_code == 409, (
            f"Expected 409, got {resp.status_code}: {resp.text}"
        )
