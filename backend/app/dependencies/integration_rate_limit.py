"""Integration rate limiter using slowapi with per-key limiting.

Custom key function extracts the API key prefix from the Authorization header
instead of using IP address. This ensures callers behind NAT/CDN get individual limits.
"""

from fastapi import Request
from slowapi import Limiter


def _get_integration_key_prefix(request: Request) -> str:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        key = auth_header[7:]
        return f"int:{key[:8]}"
    return "int:anonymous"


integration_limiter = Limiter(key_func=_get_integration_key_prefix)
