from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.schemas.auth import AuthErrorResponse, LoginRequest, LoginResponse, TokenVerifyResponse
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse, responses={401: {"model": AuthErrorResponse}, 429: {"model": AuthErrorResponse}})
async def login(request: Request, login_data: LoginRequest, session: AsyncSession = Depends(get_db)):
    """Authenticate employee with 4-digit PIN and return JWT token."""
    client_ip = _get_client_ip(request)
    auth_service = AuthService(session)

    is_locked, retry_after = await auth_service.check_rate_limit(client_ip)
    if is_locked:
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many login attempts", "retry_after": retry_after},
            headers={"Retry-After": str(retry_after)},
        )

    employee = await auth_service.authenticate_by_pin(login_data.pin, client_ip)

    if not employee:
        await auth_service.repo.record_failed_attempt(client_ip)
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    token = auth_service.create_token(employee)

    return LoginResponse(
        access_token=token,
        token_type="bearer",
        employee_id=employee.id,
        employee_name=employee.name,
        expires_in=3600 * settings.jwt_expiry_hours,
    )


@router.get("/verify", response_model=TokenVerifyResponse, responses={401: {"model": AuthErrorResponse}})
async def verify_token(request: Request, session: AsyncSession = Depends(get_db)):
    """Verify JWT token validity without requiring authentication."""
    authorization = request.headers.get("Authorization")
    if not authorization or not authorization.startswith("Bearer "):
        return TokenVerifyResponse(valid=False, employee_id=None, employee_name=None)

    token = authorization.replace("Bearer ", "")
    auth_service = AuthService(session)
    payload = auth_service.verify_token(token)

    if not payload:
        return TokenVerifyResponse(valid=False, employee_id=None, employee_name=None)

    return TokenVerifyResponse(
        valid=True,
        employee_id=int(payload.get("sub")),
        employee_name=payload.get("name"),
    )


def _get_client_ip(request: Request) -> str:
    """Extract client IP from request, handling X-Forwarded-For header."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
