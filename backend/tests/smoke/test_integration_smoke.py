"""Smoke tests: integration API endpoints against live server."""

import hashlib
import os
import secrets

import pytest

BASE = os.getenv("SMOKE_BASE_URL", "https://omarahmedayoub.xyz")
ADMIN_EMAIL = os.getenv("SMOKE_ADMIN_EMAIL", "admin@pillars.app")
ADMIN_PASSWORD = os.getenv("SMOKE_ADMIN_PASSWORD", "")


def _get_admin_token():
    import urllib.request
    import json

    url = f"{BASE}/admin/auth/login"
    data = json.dumps({"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}).encode()
    req = urllib.request.Request(
        url, data=data, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read())["access_token"]


def test_health():
    import urllib.request

    req = urllib.request.Request(f"{BASE}/health")
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200


@pytest.mark.skipif(not ADMIN_PASSWORD, reason="No admin credentials set")
def test_integration_key_lifecycle():
    import urllib.request
    import json

    token = _get_admin_token()
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    req = urllib.request.Request(
        f"{BASE}/admin/integration/keys",
        data=json.dumps({"label": "smoke-test"}).encode(),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 201
        key_data = json.loads(resp.read())
        assert "raw_key" in key_data
        raw_key = key_data["raw_key"]
        key_id = key_data["id"]

    req = urllib.request.Request(f"{BASE}/admin/integration/keys", headers=headers)
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        keys = json.loads(resp.read())
        assert any(k["id"] == key_id for k in keys)

    int_headers = {"Authorization": f"Bearer {raw_key}"}
    req = urllib.request.Request(
        f"{BASE}/api/integration/v1/expenses", headers=int_headers
    )
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        data = json.loads(resp.read())
        assert "items" in data
        assert "total" in data

    req = urllib.request.Request(
        f"{BASE}/admin/integration/keys/{key_id}",
        headers=headers,
        method="DELETE",
    )
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 204

    req = urllib.request.Request(
        f"{BASE}/api/integration/v1/expenses", headers=int_headers
    )
    try:
        urllib.request.urlopen(req)
        assert False, "Should have been 401"
    except urllib.error.HTTPError as e:
        assert e.code == 401
