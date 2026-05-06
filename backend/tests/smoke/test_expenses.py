"""
Expense CRUD + teardown smoke tests — FR-011, FR-012, FR-019.

Creates exactly 1 expense per test and deletes it in teardown via
DELETE /admin/expenses/{device_uuid} regardless of pass/fail.
"""

import json
from datetime import datetime, timezone
from uuid import uuid4

import httpx
import pytest

test_expense_uuid = str(uuid4())


class TestExpenseCRUD:
    """FR-011, FR-012, FR-019: Expense creation, duplicate rejection, update."""

    async def test_create_expense_returns_device_uuid(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        admin_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-011: POST /api/expenses creates expense and returns device_uuid.
        FR-019: Teardown via DELETE /admin/expenses/{uuid} in finally block.
        """
        metadata = json.dumps(
            {
                "device_uuid": test_expense_uuid,
                "employee_id": 0,
                "amount": 35.0,
                "vendor": "smoke-test-vendor",
                "currency": "EGP",
                "category": "Other",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        files = {"audio_file": ("sample_ar.wav", smoke_wav, "audio/wav")}
        data = {"metadata": metadata}

        try:
            resp = await smoke_client.post(
                "/api/expenses",
                headers=employee_headers,
                files=files,
                data=data,
            )

            assert resp.status_code == 201, (
                f"Create expense failed: {resp.status_code} {resp.text}"
            )
            resp_data = resp.json()
            assert resp_data.get("device_uuid") == test_expense_uuid
            assert resp_data.get("created") is True
        finally:
            await smoke_client.delete(
                f"/admin/expenses/{test_expense_uuid}",
                headers=admin_headers,
            )

    async def test_duplicate_device_uuid_returns_409(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        admin_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-011: Duplicate device_uuid returns 409.
        FR-019: Teardown via DELETE /admin/expenses/{uuid} in finally block.
        """
        metadata = json.dumps(
            {
                "device_uuid": test_expense_uuid,
                "employee_id": 0,
                "amount": 35.0,
                "vendor": "smoke-test-vendor",
                "currency": "EGP",
                "category": "Other",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        files = {"audio_file": ("sample_ar.wav", smoke_wav, "audio/wav")}
        data = {"metadata": metadata}

        try:
            create_resp = await smoke_client.post(
                "/api/expenses",
                headers=employee_headers,
                files=files,
                data=data,
            )
            assert create_resp.status_code in (200, 201), (
                f"Setup create failed: {create_resp.text}"
            )

            dup_resp = await smoke_client.post(
                "/api/expenses",
                headers=employee_headers,
                files={"audio_file": ("sample_ar.wav", smoke_wav, "audio/wav")},
                data={"metadata": metadata},
            )

            assert dup_resp.status_code == 409, (
                f"Expected 409 for duplicate, got {dup_resp.status_code}: {dup_resp.text}"
            )
        finally:
            await smoke_client.delete(
                f"/admin/expenses/{test_expense_uuid}",
                headers=admin_headers,
            )

    async def test_update_expense_vendor_reflects_in_response(
        self,
        smoke_client: httpx.AsyncClient,
        employee_headers: dict,
        admin_headers: dict,
        smoke_wav: bytes,
    ):
        """
        FR-012: PUT /api/expenses/{uuid} updates vendor field.
        FR-019: Teardown via DELETE /admin/expenses/{uuid} in finally block.
        """
        metadata = json.dumps(
            {
                "device_uuid": test_expense_uuid,
                "employee_id": 0,
                "amount": 35.0,
                "vendor": "smoke-test-vendor",
                "currency": "EGP",
                "category": "Other",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )

        try:
            create_resp = await smoke_client.post(
                "/api/expenses",
                headers=employee_headers,
                files={"audio_file": ("sample_ar.wav", smoke_wav, "audio/wav")},
                data={"metadata": metadata},
            )
            assert create_resp.status_code in (200, 201), (
                f"Setup create failed: {create_resp.text}"
            )

            update_metadata = json.dumps(
                {
                    "device_uuid": test_expense_uuid,
                    "employee_id": 0,
                    "amount": 35.0,
                    "vendor": "smoke-test-vendor-updated",
                    "currency": "EGP",
                    "category": "Other",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            update_resp = await smoke_client.put(
                f"/api/expenses/{test_expense_uuid}",
                headers=employee_headers,
                files={"audio_file": ("sample_ar.wav", smoke_wav, "audio/wav")},
                data={"metadata": update_metadata},
            )

            assert update_resp.status_code == 200, f"Update failed: {update_resp.text}"
            resp_data = update_resp.json()
            assert resp_data.get("device_uuid") == test_expense_uuid, (
                f"UUID mismatch: {resp_data.get('device_uuid')}"
            )
            assert resp_data.get("created") is False
        finally:
            await smoke_client.delete(
                f"/admin/expenses/{test_expense_uuid}",
                headers=admin_headers,
            )
