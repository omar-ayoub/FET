"""Cursor encoding/decoding for integration API pagination.

Pure functions — no database dependency. These were extracted from
the repository layer since they are serialization utilities, not DB queries.
"""

import base64
import json
from datetime import datetime


def encode_cursor(updated_at, device_uuid) -> str:
    payload = json.dumps(
        {
            "updated_at": updated_at.isoformat() if updated_at else None,
            "id": str(device_uuid),
        }
    )
    return base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")


def decode_cursor(token: str) -> dict:
    padding = 4 - len(token) % 4
    if padding != 4:
        token += "=" * padding
    try:
        payload = base64.urlsafe_b64decode(token).decode()
    except Exception:
        raise ValueError("Malformed cursor")
    try:
        data = json.loads(payload)
    except json.JSONDecodeError:
        raise ValueError("Malformed cursor")
    if "updated_at" not in data or "id" not in data:
        raise ValueError("Malformed cursor")
    data["updated_at"] = datetime.fromisoformat(data["updated_at"])
    return data
