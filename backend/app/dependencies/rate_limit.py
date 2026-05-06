from fastapi import Request
from jose import JWTError, jwt
from slowapi import Limiter

from app.config import settings


def _get_employee_id(request: Request) -> str:
    """Extract employee ID from JWT for per-user rate limiting."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
        try:
            payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
            employee_id = payload.get("sub")
            if employee_id:
                return str(employee_id)
        except JWTError:
            pass
    # Fall back to IP address for unauthenticated requests
    return request.client.host if request.client else "anonymous"


limiter = Limiter(key_func=_get_employee_id)
