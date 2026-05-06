"""Admin service — employee management and admin auth."""
import bcrypt
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.models.employee import Employee
from app.repositories.admin_repo import AdminRepository
from app.services.admin_audit_service import log_action

logger = structlog.get_logger(__name__)


async def authenticate_admin(
    session: AsyncSession, email: str, password: str, ip_address: str
) -> Employee | None:
    """Authenticate an admin by email and password.

    Verifies employee is an admin and password is correct.
    """
    from app.services.auth import AuthService

    auth_service = AuthService(session)

    # Check rate limit first
    is_locked, retry_after = await auth_service.check_rate_limit(ip_address)
    if is_locked:
        return None

    # Authenticate by email/password
    try:
        employee = await auth_service.authenticate_by_email_password(email, password, ip_address)
    except ValueError as e:
        error_code = str(e).strip("'\"")
        logger.warning("admin_login_failed", email=email, reason=error_code)
        return None

    # Verify admin status
    if not employee.is_admin:
        logger.warning("admin_login_non_admin", employee_id=employee.id)
        await auth_service.repo.record_failed_attempt(ip_address)
        return None

    logger.info("admin_login_success", employee_id=employee.id)
    return employee


async def create_employee(
    session: AsyncSession,
    *,
    name: str,
    email: str,
    password: str,
    pin: str | None = None,
    is_admin: bool = False,
    admin_password: str | None = None,
    created_by_admin_id: int | None = None,
    ip_address: str | None = None,
) -> Employee:
    """Create a new employee. Raises ValueError if email or PIN is already taken."""
    from app.repositories.auth import AuthRepository
    auth_repo = AuthRepository(session)

    if pin is not None and await auth_repo.pin_is_taken(pin):
        raise ValueError("PIN is already in use by another employee")

    if await auth_repo.email_is_taken(email.lower().strip()):
        raise ValueError("Email is already in use by another employee")

    pin_hash = bcrypt.hashpw(pin.encode(), bcrypt.gensalt()).decode() if pin else None
    password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

    admin_password_hash = None
    if is_admin and admin_password:
        admin_password_hash = bcrypt.hashpw(
            admin_password.encode(), bcrypt.gensalt()
        ).decode()

    employee = Employee(
        name=name,
        pin_hash=pin_hash,
        is_active=True,
        is_admin=is_admin,
        admin_password_hash=admin_password_hash,
        email=email.lower().strip(),
        password_hash=password_hash,
        account_status="active",
    )
    session.add(employee)
    await session.flush()

    await log_action(
        session,
        admin_id=created_by_admin_id,
        action="employee.create",
        target_type="employee",
        target_id=str(employee.id),
        new_value={"name": name, "is_admin": is_admin},
        ip_address=ip_address,
    )

    logger.info("employee_created", employee_id=employee.id, name=name)
    return employee


async def update_employee(
    session: AsyncSession,
    employee: Employee,
    *,
    name: str | None = None,
    is_active: bool | None = None,
    is_admin: bool | None = None,
    new_pin: str | None = None,
    new_password: str | None = None,
    admin_password: str | None = None,
    updated_by_admin_id: int | None = None,
    ip_address: str | None = None,
) -> Employee:
    """Update an existing employee."""
    old_value: dict = {}
    new_value: dict = {}

    if name is not None and name != employee.name:
        old_value["name"] = employee.name
        new_value["name"] = name
        employee.name = name

    if is_active is not None and is_active != employee.is_active:
        old_value["is_active"] = employee.is_active
        new_value["is_active"] = is_active
        employee.is_active = is_active

    if is_admin is not None and is_admin != employee.is_admin:
        old_value["is_admin"] = employee.is_admin
        new_value["is_admin"] = is_admin
        employee.is_admin = is_admin

    if new_pin is not None:
        from app.repositories.auth import AuthRepository
        auth_repo = AuthRepository(session)
        if await auth_repo.pin_is_taken(new_pin, exclude_employee_id=employee.id):
            raise ValueError("PIN is already in use by another employee")
        employee.pin_hash = bcrypt.hashpw(new_pin.encode(), bcrypt.gensalt()).decode()
        new_value["pin_changed"] = True

    if new_password is not None:
        employee.password_hash = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt()).decode()
        employee.account_status = "active"
        new_value["password_changed"] = True

    if admin_password is not None:
        employee.admin_password_hash = bcrypt.hashpw(
            admin_password.encode(), bcrypt.gensalt()
        ).decode()
        new_value["admin_password_changed"] = True

    await session.flush()

    if old_value or new_value:
        await log_action(
            session,
            admin_id=updated_by_admin_id,
            action="employee.update",
            target_type="employee",
            target_id=str(employee.id),
            old_value=old_value or None,
            new_value=new_value or None,
            ip_address=ip_address,
        )

    return employee
