from datetime import datetime, timedelta, timezone
from typing import Optional
import hashlib
import secrets

import bcrypt
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.employee import Employee
from app.repositories.auth import AuthRepository
from app.repositories.auth_token_repo import AuthTokenRepository
import structlog

logger = structlog.get_logger(__name__)


class AuthService:
    RATE_LIMIT_ATTEMPTS = 5
    RATE_LIMIT_WINDOW_MINUTES = 15

    def __init__(self, session: AsyncSession):
        self.session = session
        self.repo = AuthRepository(session)
        self.token_repo = AuthTokenRepository(session)

    async def authenticate_by_pin(
        self, pin: str, ip_address: str
    ) -> Optional[Employee]:
        """Authenticate employee by PIN with timing-safe comparison."""
        active_employees = await self.repo.find_active_employees()

        for employee in active_employees:
            if bcrypt.checkpw(pin.encode(), employee.pin_hash.encode()):
                logger.info(
                    "auth_login_success",
                    employee_id=employee.id,
                    employee_name=employee.name,
                    ip_address=ip_address,
                )
                await self.repo.clear_attempts(ip_address)
                return employee

        logger.warning(
            "auth_login_failed",
            ip_address=ip_address,
            attempt_count=await self.repo.count_recent_attempts(
                ip_address, self.RATE_LIMIT_WINDOW_MINUTES
            ),
        )
        return None

    def create_token(self, employee: Employee, *, admin: bool = False) -> str:
        """Create JWT token for authenticated employee.

        When admin=True, uses the shorter admin_jwt_expiry_hours and sets is_admin claim.
        """
        now = datetime.now(timezone.utc)
        expiry_hours = (
            settings.admin_jwt_expiry_hours if admin else settings.jwt_expiry_hours
        )
        expiry = now + timedelta(hours=expiry_hours)

        payload = {
            "sub": str(employee.id),
            "name": employee.name,
            "is_admin": admin,
            "iat": int(now.timestamp()),
            "exp": int(expiry.timestamp()),
        }

        token = jwt.encode(payload, settings.secret_key, algorithm="HS256")
        return token

    def verify_token(self, token: str) -> Optional[dict]:
        """Verify and decode JWT token."""
        try:
            payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
            logger.debug("auth_token_verified", employee_id=payload.get("sub"))
            return payload
        except JWTError as e:
            logger.debug("auth_token_invalid", reason=str(e))
            return None

    async def check_rate_limit(self, ip_address: str) -> tuple[bool, Optional[int]]:
        """
        Check if IP is rate limited.
        Returns (is_locked, retry_after_seconds).
        """
        await self.repo.prune_expired_attempts(self.RATE_LIMIT_WINDOW_MINUTES)
        count = await self.repo.count_recent_attempts(
            ip_address, self.RATE_LIMIT_WINDOW_MINUTES
        )

        if count >= self.RATE_LIMIT_ATTEMPTS:
            logger.warning(
                "auth_lockout_triggered",
                ip_address=ip_address,
                window_start=(
                    datetime.now(timezone.utc)
                    - timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)
                ).isoformat(),
            )

            oldest_attempt_in_window = await self._get_oldest_attempt_in_window(
                ip_address
            )
            if oldest_attempt_in_window:
                lockout_expiry = oldest_attempt_in_window + timedelta(
                    minutes=self.RATE_LIMIT_WINDOW_MINUTES
                )
                retry_after = int(
                    (lockout_expiry - datetime.now(timezone.utc)).total_seconds()
                )
                return True, max(0, retry_after)
            return True, 0

        return False, None

    async def _get_oldest_attempt_in_window(
        self, ip_address: str
    ) -> Optional[datetime]:
        """Get the timestamp of the oldest attempt within the rate limit window."""
        from sqlalchemy import select
        from app.models.rate_limit import RateLimitAttempt

        window_start = datetime.now(timezone.utc) - timedelta(
            minutes=self.RATE_LIMIT_WINDOW_MINUTES
        )
        stmt = (
            select(RateLimitAttempt)
            .where(
                RateLimitAttempt.ip_address == ip_address,
                RateLimitAttempt.attempted_at >= window_start,
            )
            .order_by(RateLimitAttempt.attempted_at)
            .limit(1)
        )
        result = await self.session.execute(stmt)
        attempt = result.scalar_one_or_none()
        return attempt.attempted_at if attempt else None

    async def authenticate_by_email_password(
        self, email: str, password: str, ip_address: str
    ) -> Optional[Employee]:
        """Authenticate employee by email and password.

        Returns employee if credentials valid and account is active.
        Raises typed exceptions for invalid/locked/pending accounts.
        """
        email = email.lower().strip()
        employee = await self.token_repo.find_employee_by_email(email)

        if not employee:
            logger.warning(
                "auth_email_not_found",
                email=email,
                ip_address=ip_address,
            )
            await self.repo.record_failed_attempt(ip_address)
            raise ValueError("invalid_credentials")

        if employee.account_status == "locked":
            logger.warning(
                "auth_account_locked",
                email=email,
                employee_id=employee.id,
                ip_address=ip_address,
            )
            raise ValueError("account_locked")

        if employee.account_status == "pending_setup":
            logger.warning(
                "auth_account_pending_setup",
                email=email,
                employee_id=employee.id,
                ip_address=ip_address,
            )
            raise ValueError("account_pending")

        if employee.account_status == "deactivated":
            logger.warning(
                "auth_account_deactivated",
                email=email,
                employee_id=employee.id,
                ip_address=ip_address,
            )
            raise ValueError("account_deactivated")

        if not employee.password_hash:
            logger.warning(
                "auth_password_not_set",
                email=email,
                employee_id=employee.id,
                ip_address=ip_address,
            )
            raise ValueError("invalid_credentials")

        if not bcrypt.checkpw(password.encode(), employee.password_hash.encode()):
            employee.failed_login_count += 1
            if employee.failed_login_count >= settings.auth_lockout_threshold:
                employee.account_status = "locked"
                logger.warning(
                    "auth_account_locked_due_to_attempts",
                    email=email,
                    employee_id=employee.id,
                    attempt_count=employee.failed_login_count,
                    ip_address=ip_address,
                )
            await self.session.flush()
            logger.warning(
                "auth_password_mismatch",
                email=email,
                employee_id=employee.id,
                failed_count=employee.failed_login_count,
                ip_address=ip_address,
            )
            await self.repo.record_failed_attempt(ip_address)
            raise ValueError("invalid_credentials")

        # Success: reset failed login count
        employee.failed_login_count = 0
        await self.session.flush()
        logger.info(
            "auth_email_password_success",
            employee_id=employee.id,
            email=email,
            ip_address=ip_address,
        )
        await self.repo.clear_attempts(ip_address)
        return employee

    async def unlock_by_password_reset(self, employee: Employee) -> None:
        """Unlock an account after successful password reset."""
        employee.failed_login_count = 0
        employee.account_status = "active"
        await self.session.flush()
        logger.info(
            "auth_account_unlocked_by_reset",
            employee_id=employee.id,
            email=employee.email,
        )

    def _generate_token(self) -> tuple[str, str]:
        """Return (raw_token, sha256_hex_hash)."""
        raw = secrets.token_urlsafe(32)
        hashed = hashlib.sha256(raw.encode()).hexdigest()
        return raw, hashed

    async def create_setup_token(self, employee: Employee) -> str:
        """Create a password-setup token, store hash, return raw token."""
        raw, hashed = self._generate_token()
        expires = datetime.now(timezone.utc) + timedelta(hours=settings.auth_setup_token_expiry_hours)
        await self.token_repo.create_auth_token(employee.id, hashed, "setup", expires)
        await self.session.commit()
        return raw

    async def create_reset_token(self, employee: Employee) -> str:
        """Create a password-reset token, store hash, return raw token."""
        raw, hashed = self._generate_token()
        expires = datetime.now(timezone.utc) + timedelta(hours=settings.auth_reset_token_expiry_hours)
        await self.token_repo.create_auth_token(employee.id, hashed, "reset", expires)
        await self.session.commit()
        return raw

    async def _load_employee_by_id(self, employee_id: int) -> Optional[Employee]:
        from sqlalchemy import select
        result = await self.session.execute(select(Employee).where(Employee.id == employee_id))
        return result.scalar_one_or_none()

    async def consume_setup_token(self, raw_token: str, new_password: str) -> Optional[Employee]:
        """Validate setup token, set password, mark used. Returns employee or None."""
        hashed = hashlib.sha256(raw_token.encode()).hexdigest()
        auth_token = await self.token_repo.find_auth_token_by_hash(hashed, "setup")
        if not auth_token:
            return None
        if auth_token.expires_at < datetime.now(timezone.utc):
            return None

        employee = await self._load_employee_by_id(auth_token.employee_id)
        if not employee:
            return None

        password_hash = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt()).decode()
        employee.password_hash = password_hash
        employee.account_status = "active"
        employee.failed_login_count = 0
        await self.token_repo.consume_auth_token(auth_token.id)
        await self.session.commit()
        logger.info("auth_setup_password_complete", employee_id=employee.id)
        return employee

    async def consume_reset_token(self, raw_token: str, new_password: str) -> Optional[Employee]:
        """Validate reset token, update password, mark used. Returns employee or None."""
        hashed = hashlib.sha256(raw_token.encode()).hexdigest()
        auth_token = await self.token_repo.find_auth_token_by_hash(hashed, "reset")
        if not auth_token:
            return None
        if auth_token.expires_at < datetime.now(timezone.utc):
            return None

        employee = await self._load_employee_by_id(auth_token.employee_id)
        if not employee:
            return None

        password_hash = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt()).decode()
        employee.password_hash = password_hash
        await self.unlock_by_password_reset(employee)
        await self.token_repo.consume_auth_token(auth_token.id)
        await self.session.commit()
        logger.info("auth_reset_password_complete", employee_id=employee.id)
        return employee
