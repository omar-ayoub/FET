from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.employee import Employee
from app.services.auth import AuthService


async def get_current_employee(
    authorization: Annotated[str, Header()],
    session: AsyncSession = Depends(get_db),
) -> Employee:
    """FastAPI dependency to extract and verify JWT token, returning authenticated employee."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication header",
        )

    token = authorization.replace("Bearer ", "")
    auth_service = AuthService(session)
    payload = auth_service.verify_token(token)

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
        )

    employee_id = int(payload.get("sub"))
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

    return employee
