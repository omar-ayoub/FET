"""Admin authentication endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.schemas.admin_auth import AdminLoginRequest, AdminLoginResponse
from app.schemas.auth import TokenVerifyResponse
from app.services.admin_service import authenticate_admin
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["admin-auth"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=AdminLoginResponse)
async def admin_login(
    request: Request,
    login_data: AdminLoginRequest,
    session: AsyncSession = Depends(get_db),
):
    """Authenticate admin with email and password."""
    client_ip = _get_client_ip(request)
    employee = await authenticate_admin(
        session, login_data.email, login_data.password, client_ip
    )

    if not employee:
        await session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin credentials",
        )

    auth_service = AuthService(session)
    token = auth_service.create_token(employee, admin=True)
    await session.commit()

    return AdminLoginResponse(
        access_token=token,
        token_type="bearer",
        employee_id=employee.id,
        employee_name=employee.name,
        is_admin=True,
        expires_in=3600 * settings.admin_jwt_expiry_hours,
    )


@router.get("/verify", response_model=TokenVerifyResponse)
async def admin_verify(request: Request, session: AsyncSession = Depends(get_db)):
    """Verify admin JWT validity."""
    authorization = request.headers.get("Authorization")
    if not authorization or not authorization.startswith("Bearer "):
        return TokenVerifyResponse(valid=False, employee_id=None, employee_name=None)

    token = authorization.replace("Bearer ", "")
    auth_service = AuthService(session)
    payload = auth_service.verify_token(token)

    if not payload or not payload.get("is_admin"):
        return TokenVerifyResponse(valid=False, employee_id=None, employee_name=None)

    return TokenVerifyResponse(
        valid=True,
        employee_id=int(payload.get("sub")),
        employee_name=payload.get("name"),
    )
