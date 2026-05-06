"""
Corrections and glossary sync smoke tests — FR-013, FR-014.

Verifies corrections batch and glossary sync endpoints accept valid
payloads and return 200. No teardown needed (additive, low-volume).
"""

from datetime import datetime, timezone
from uuid import uuid4

import httpx
import pytest


class TestCorrections:
    """FR-013: Correction batch submission."""

    async def test_batch_corrections_returns_200(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
    ):
        """
        FR-013: POST /api/corrections/batch accepts a valid correction.
        """
        payload = {
            "corrections": [
                {
                    "expense_device_uuid": str(uuid4()),
                    "field_name": "vendor",
                    "ai_value": "smoke-ai-vendor",
                    "human_value": "smoke-human-vendor",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
            ]
        }
        resp = await smoke_client.post(
            "/api/corrections/batch",
            headers={**employee_headers, "Content-Type": "application/json"},
            json=payload,
        )

        assert resp.status_code == 200, f"Corrections batch failed: {resp.text}"


class TestGlossary:
    """FR-014: Glossary sync."""

    async def test_glossary_sync_returns_200(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
    ):
        """
        FR-014: POST /api/glossary/sync accepts a valid glossary entry.
        """
        payload = {
            "entries": [
                {
                    "field_name": "vendor",
                    "canonical_value": f"smoke-canonical-{uuid4()}",
                    "aliases": ["smoke-alias-1"],
                    "usage_count": 0,
                    "last_used_at": datetime.now(timezone.utc).isoformat(),
                }
            ]
        }
        resp = await smoke_client.post(
            "/api/glossary/sync",
            headers={**employee_headers, "Content-Type": "application/json"},
            json=payload,
        )

        assert resp.status_code == 200, f"Glossary sync failed: {resp.text}"
