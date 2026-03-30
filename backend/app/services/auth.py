from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.employee import Employee
from app.repositories.auth import AuthRepository
logger = None


def get_logger():
    global logger
    if logger is None:
        import structlog
        logger = structlog.get_logger(__name__)
    return logger


class AuthService:
    RATE_LIMIT_ATTEMPTS = 5
    RATE_LIMIT_WINDOW_MINUTES = 15

    def __init__(self, session: AsyncSession):
        self.session = session
        self.repo = AuthRepository(session)

    async def authenticate_by_pin(self, pin: str, ip_address: str) -> Optional[Employee]:
        """Authenticate employee by PIN with timing-safe comparison."""
        active_employees = await self.repo.find_active_employees()

        for employee in active_employees:
            if bcrypt.checkpw(pin.encode(), employee.pin_hash.encode()):
                log = get_logger()
                log.info(
                    "auth_login_success",
                    employee_id=employee.id,
                    employee_name=employee.name,
                    ip_address=ip_address,
                )
                await self.repo.clear_attempts(ip_address)
                return employee

        log = get_logger()
        log.warning(
            "auth_login_failed",
            ip_address=ip_address,
            attempt_count=await self.repo.count_recent_attempts(ip_address, self.RATE_LIMIT_WINDOW_MINUTES),
        )
        return None

    def create_token(self, employee: Employee, *, admin: bool = False) -> str:
        """Create JWT token for authenticated employee.

        When admin=True, uses the shorter admin_jwt_expiry_hours and sets is_admin claim.
        """
        now = datetime.now(timezone.utc)
        expiry_hours = settings.admin_jwt_expiry_hours if admin else settings.jwt_expiry_hours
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
        log = get_logger()
        try:
            payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
            log.debug("auth_token_verified", employee_id=payload.get("sub"))
            return payload
        except JWTError as e:
            log.debug("auth_token_invalid", reason=str(e))
            return None

    async def check_rate_limit(self, ip_address: str) -> tuple[bool, Optional[int]]:
        """
        Check if IP is rate limited.
        Returns (is_locked, retry_after_seconds).
        """
        await self.repo.prune_expired_attempts(self.RATE_LIMIT_WINDOW_MINUTES)
        count = await self.repo.count_recent_attempts(ip_address, self.RATE_LIMIT_WINDOW_MINUTES)

        if count >= self.RATE_LIMIT_ATTEMPTS:
            log = get_logger()
            log.warning(
                "auth_lockout_triggered",
                ip_address=ip_address,
                window_start=(datetime.now() - timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)).isoformat(),
            )

            oldest_attempt_in_window = await self._get_oldest_attempt_in_window(ip_address)
            if oldest_attempt_in_window:
                lockout_expiry = oldest_attempt_in_window + timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)
                retry_after = int((lockout_expiry - datetime.now(timezone.utc)).total_seconds())
                return True, max(0, retry_after)
            return True, 0

        return False, None

    async def _get_oldest_attempt_in_window(self, ip_address: str) -> Optional[datetime]:
        """Get the timestamp of the oldest attempt within the rate limit window."""
        from sqlalchemy import select
        from app.models.rate_limit import RateLimitAttempt

        window_start = datetime.now(timezone.utc) - timedelta(minutes=self.RATE_LIMIT_WINDOW_MINUTES)
        stmt = (
            select(RateLimitAttempt)
            .where(
                RateLimitAttempt.ip_address == ip_address,
                RateLimitAttempt.attempted_at >= window_start
            )
            .order_by(RateLimitAttempt.attempted_at)
            .limit(1)
        )
        result = await self.session.execute(stmt)
        attempt = result.scalar_one_or_none()
        return attempt.attempted_at if attempt else None
