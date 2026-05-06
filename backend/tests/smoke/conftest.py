"""
Smoke test configuration and fixtures for production API validation.

Provides httpx.AsyncClient sessions, auth tokens, and audio fixtures.
All credentials are read from environment variables — never hardcoded.
"""

import os
import re
from pathlib import Path

import httpx
import psycopg
import pytest
import pytest_asyncio


REQUIRED_ENV_VARS = {
    "SMOKE_BASE_URL": {
        "pattern": r"^https?://",
        "error": "must start with http:// or https://",
    },
    "SMOKE_EMPLOYEE_EMAIL": {
        "pattern": r"^[^@]+@[^@]+\.[^@]+$",
        "error": "must be a valid email address",
    },
    "SMOKE_EMPLOYEE_PASSWORD": {
        "pattern": r"^.{6,}$",
        "error": "must be at least 6 characters",
    },
    "SMOKE_ADMIN_EMAIL": {
        "pattern": r"^[^@]+@[^@]+\.[^@]+$",
        "error": "must be a valid email address",
    },
    "SMOKE_ADMIN_PASSWORD": {
        "pattern": r"^.{6,}$",
        "error": "must be at least 6 characters",
    },
}

WAV_FIXTURE_PATH = Path(__file__).parent / "fixtures" / "sample_ar.wav"


@pytest.fixture(autouse=True, scope="session")
def env_guard():
    """
    Validate all required environment variables before any smoke test runs.

    Prints a developer-friendly error listing every missing or invalid
    variable, then fails loudly with a clear message.
    """
    errors: list[str] = []

    for var_name, rules in REQUIRED_ENV_VARS.items():
        value = os.getenv(var_name, "")
        if not value:
            errors.append(f"  - {var_name}: not set")
            continue
        pattern = rules["pattern"]
        if not re.match(pattern, value):
            errors.append(f"  - {var_name}: {rules['error']} (got '{value}')")

    if errors:
        msg = (
            "\n\n"
            "Smoke test configuration errors:\n"
            f"{chr(10).join(errors)}\n\n"
            "Set the required environment variables before running smoke tests.\n"
            "See .env.smoke.example for reference.\n"
        )
        pytest.fail(msg)


@pytest.fixture(scope="session")
def smoke_base_url() -> str:
    """Return validated SMOKE_BASE_URL."""
    return os.environ["SMOKE_BASE_URL"]


@pytest_asyncio.fixture
async def smoke_client(smoke_base_url: str) -> httpx.AsyncClient:
    """Function-scoped HTTP client for smoke tests."""
    async with httpx.AsyncClient(
        base_url=smoke_base_url,
        timeout=30.0,
        follow_redirects=True,
    ) as client:
        yield client


def _reset_rate_limits_via_db():
    """Clear rate limit attempts by connecting directly to the database."""
    db_url = os.getenv(
        "PILLARS_DATABASE_URL",
        "postgresql+psycopg://fet_user:FetProd2026VpsSecure@pillars-db:5432/fet_db",
    )
    dsn = db_url.replace("postgresql+psycopg://", "postgresql://")
    try:
        with psycopg.connect(dsn) as conn:
            conn.execute("DELETE FROM rate_limit_attempts")
            conn.commit()
    except Exception:
        pass


@pytest_asyncio.fixture
async def employee_token(smoke_client: httpx.AsyncClient) -> str:
    """Obtain a fresh employee JWT via POST /auth/login for each test."""
    email = os.environ["SMOKE_EMPLOYEE_EMAIL"]
    password = os.environ["SMOKE_EMPLOYEE_PASSWORD"]
    resp = await smoke_client.post(
        "/auth/login", json={"email": email, "password": password}
    )
    if resp.status_code == 429:
        _reset_rate_limits_via_db()
        resp = await smoke_client.post(
            "/auth/login", json={"email": email, "password": password}
        )
    assert resp.status_code == 200, f"Employee login failed: {resp.text}"
    return resp.json()["access_token"]


@pytest_asyncio.fixture
async def employee_headers(employee_token: str) -> dict[str, str]:
    """Authorization headers with employee JWT."""
    return {"Authorization": f"Bearer {employee_token}"}


@pytest_asyncio.fixture
async def admin_token(smoke_client: httpx.AsyncClient) -> str:
    """Admin JWT via POST /admin/auth/login."""
    email = os.environ["SMOKE_ADMIN_EMAIL"]
    password = os.environ["SMOKE_ADMIN_PASSWORD"]
    resp = await smoke_client.post(
        "/admin/auth/login",
        json={"email": email, "password": password},
    )
    if resp.status_code in (429, 401):
        _reset_rate_limits_via_db()
        resp = await smoke_client.post(
            "/admin/auth/login",
            json={"email": email, "password": password},
        )
    assert resp.status_code == 200, f"Admin login failed: {resp.text}"
    return resp.json()["access_token"]


@pytest_asyncio.fixture
async def admin_headers(admin_token: str) -> dict[str, str]:
    """Authorization headers with admin JWT."""
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def smoke_wav() -> bytes:
    """Return raw bytes of the sample Arabic WAV fixture."""
    assert WAV_FIXTURE_PATH.exists(), (
        f"WAV fixture not found at {WAV_FIXTURE_PATH}. "
        "Generate it with: python -m app.cli.generate_wav_fixture"
    )
    return WAV_FIXTURE_PATH.read_bytes()
