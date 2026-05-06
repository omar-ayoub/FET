from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.employee import Employee
from app.services.auth import AuthService

_bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_employee(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    session: AsyncSession = Depends(get_db),
) -> Employee:
    """FastAPI dependency to extract and verify JWT token, returning authenticated employee."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication header",
        )

    token = credentials.credentials
    auth_service = AuthService(session)
    payload = auth_service.verify_token(token)

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
        )

    employee_id = int(payload.get("sub") or 0)
    from sqlalchemy import select
    stmt = select(Employee).where(Employee.id == employee_id)
    result = await session.execute(stmt)
    employee = result.scalar_one_or_none()

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Employee not found",
        )

    if not employee.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Employee account is inactive",
        )

    request.state.employee = employee
    return employee


async def get_current_admin(
    employee: Employee = Depends(get_current_employee),
) -> Employee:
    """FastAPI dependency that requires the authenticated employee to be an admin."""
    if not employee.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return employee
