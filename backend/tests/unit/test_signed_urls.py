"""Unit tests: HMAC signed URL tokens"""

import time
from uuid import UUID

import pytest

from app.utils.signed_urls import generate_file_token, verify_file_token


def test_round_trip_generate_verify():
    uuid = UUID("550e8400-e29b-41d4-a716-446655440000")
    token = generate_file_token(uuid, "audio", ttl_seconds=900)
    result_uuid, result_type = verify_file_token(token)
    assert result_uuid == uuid
    assert result_type == "audio"


def test_image_type_round_trip():
    uuid = UUID("550e8400-e29b-41d4-a716-446655440001")
    token = generate_file_token(uuid, "image", ttl_seconds=900)
    result_uuid, result_type = verify_file_token(token)
    assert result_uuid == uuid
    assert result_type == "image"


def test_expired_token_rejected():
    uuid = UUID("550e8400-e29b-41d4-a716-446655440002")
    token = generate_file_token(uuid, "audio", ttl_seconds=-1)
    with pytest.raises(PermissionError, match="expired"):
        verify_file_token(token)


def test_tampered_signature_rejected():
    uuid = UUID("550e8400-e29b-41d4-a716-446655440003")
    token = generate_file_token(uuid, "audio", ttl_seconds=900)
    parts = token.split(".")
    tampered = parts[0] + "." + "a" * len(parts[1])
    with pytest.raises(PermissionError, match="Invalid"):
        verify_file_token(tampered)


def test_malformed_token_rejected():
    with pytest.raises(ValueError, match="Malformed"):
        verify_file_token("no-dot-here")


def test_type_mismatch_rejected():
    uuid = UUID("550e8400-e29b-41d4-a716-446655440004")
    from unittest.mock import patch
    import app.utils.signed_urls as su

    payload = f"{uuid}:video:9999999999"
    import hmac, hashlib, base64
    from app.config import settings

    sig = hmac.new(
        settings.secret_key.encode(), payload.encode(), hashlib.sha256
    ).hexdigest()
    b64 = base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")
    token = f"{b64}.{sig}"
    with pytest.raises(ValueError, match="Invalid file type"):
        verify_file_token(token)
