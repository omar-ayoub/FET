from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.schemas.auth import (
    AuthErrorResponse, LoginRequest, LoginResponse, TokenVerifyResponse,
    ForgotPasswordRequest, SetPasswordRequest, ResetPasswordRequest
)
from app.services.auth import AuthService
from app.services.email_service import send_reset_password_email, send_setup_password_email

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse, responses={401: {"model": AuthErrorResponse}, 403: {"model": AuthErrorResponse}, 429: {"model": AuthErrorResponse}})
async def login(request: Request, login_data: LoginRequest, session: AsyncSession = Depends(get_db)):
    """Authenticate employee with email and password and return JWT token."""
    client_ip = _get_client_ip(request)
    auth_service = AuthService(session)

    is_locked, retry_after = await auth_service.check_rate_limit(client_ip)
    if is_locked:
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many login attempts", "retry_after": retry_after},
            headers={"Retry-After": str(retry_after)},
        )

    try:
        employee = await auth_service.authenticate_by_email_password(
            login_data.email, login_data.password, client_ip
        )
    except ValueError as e:
        error_code = str(e).strip("'\"")
        await session.commit()

        if error_code == "account_locked":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is locked. Please reset your password or contact an admin.",
            )
        elif error_code == "account_pending":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account pending setup. Please check your email for setup instructions.",
            )
        elif error_code == "account_deactivated":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated. Contact an admin.",
            )
        else:  # invalid_credentials
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

    token = auth_service.create_token(employee, admin=employee.is_admin)
    await session.commit()

    return LoginResponse(
        access_token=token,
        token_type="bearer",
        employee_id=employee.id,
        employee_name=employee.name,
        is_admin=employee.is_admin,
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


@router.post("/forgot-password", status_code=200)
async def forgot_password(body: ForgotPasswordRequest, session: AsyncSession = Depends(get_db)):
    """Request a password reset email. Always returns 200 (anti-enumeration)."""
    auth_service = AuthService(session)
    employee = await auth_service.token_repo.find_employee_by_email(body.email.lower().strip())
    if employee and employee.account_status != "deactivated":
        try:
            raw_token = await auth_service.create_reset_token(employee)
            send_reset_password_email(employee.email, employee.name, raw_token)
        except Exception:
            pass  # never leak errors to caller
    return {"message": "If that email is registered, a reset link has been sent."}


@router.post("/setup-password", status_code=200)
async def setup_password(body: SetPasswordRequest, session: AsyncSession = Depends(get_db)):
    """Complete initial password setup using a one-time token."""
    auth_service = AuthService(session)
    employee = await auth_service.consume_setup_token(body.token, body.password)
    if not employee:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token.")
    return {"message": "Password set successfully. You can now log in."}


@router.post("/reset-password", status_code=200)
async def reset_password(body: ResetPasswordRequest, session: AsyncSession = Depends(get_db)):
    """Reset password using a one-time token from the forgot-password email."""
    auth_service = AuthService(session)
    employee = await auth_service.consume_reset_token(body.token, body.password)
    if not employee:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token.")
    return {"message": "Password reset successfully. You can now log in."}


def _get_client_ip(request: Request) -> str:
    """Extract client IP from request, handling X-Forwarded-For header."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
