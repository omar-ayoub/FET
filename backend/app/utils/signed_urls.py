"""HMAC-SHA256 signed URL tokens for integration file access.

Token format: base64url({uuid}:{file_type}:{expiry_unix}).{hmac_signature}
The token carries no file path — the server derives the path from the expense
UUID and file type after verifying the token. This makes path traversal
structurally impossible.
"""

import base64
import hashlib
import hmac
import json
import time
from typing import Literal
from uuid import UUID

from app.config import settings


def generate_file_token(
    uuid: UUID,
    file_type: Literal["audio", "image"],
    ttl_seconds: int,
) -> str:
    expiry = int(time.time()) + ttl_seconds
    payload = f"{uuid}:{file_type}:{expiry}"
    signature = hmac.new(
        settings.secret_key.encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()
    payload_b64 = base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")
    return f"{payload_b64}.{signature}"


def verify_file_token(token: str) -> tuple[UUID, str]:
    parts = token.split(".")
    if len(parts) != 2:
        raise ValueError("Malformed token")

    payload_b64, signature = parts
    padding = 4 - len(payload_b64) % 4
    if padding != 4:
        payload_b64 += "=" * padding

    try:
        payload = base64.urlsafe_b64decode(payload_b64).decode()
    except Exception:
        raise ValueError("Malformed token")

    expected_sig = hmac.new(
        settings.secret_key.encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(signature, expected_sig):
        raise PermissionError("Invalid token signature")

    pieces = payload.split(":")
    if len(pieces) != 3:
        raise ValueError("Malformed token payload")

    try:
        file_uuid = UUID(pieces[0])
    except ValueError:
        raise ValueError("Invalid UUID in token")

    file_type = pieces[1]
    if file_type not in ("audio", "image"):
        raise ValueError("Invalid file type in token")

    try:
        expiry_ts = int(pieces[2])
    except ValueError:
        raise ValueError("Invalid expiry in token")

    if time.time() > expiry_ts:
        raise PermissionError("Token expired")

    return file_uuid, file_type
