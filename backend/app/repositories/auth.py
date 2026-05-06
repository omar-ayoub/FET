from datetime import datetime, timedelta, timezone

import bcrypt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.employee import Employee
from app.models.rate_limit import RateLimitAttempt


class AuthRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def find_active_employees(self) -> list[Employee]:
        """Find all active employees for PIN verification."""
        stmt = select(Employee).where(Employee.is_active == True)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def email_is_taken(self, email: str, exclude_employee_id: int | None = None) -> bool:
        """Check if any employee already uses this email."""
        stmt = select(Employee).where(Employee.email == email.lower())
        if exclude_employee_id is not None:
            stmt = stmt.where(Employee.id != exclude_employee_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def pin_is_taken(self, pin: str, exclude_employee_id: int | None = None) -> bool:
        """Check if any active employee already uses this PIN."""
        stmt = select(Employee).where(Employee.is_active == True)
        if exclude_employee_id is not None:
            stmt = stmt.where(Employee.id != exclude_employee_id)
        result = await self.session.execute(stmt)
        for employee in result.scalars().all():
            if bcrypt.checkpw(pin.encode(), employee.pin_hash.encode()):
                return True
        return False

    async def count_recent_attempts(self, ip_address: str, window_minutes: int) -> int:
        """Count failed login attempts from IP within time window."""
        window_start = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
        stmt = select(RateLimitAttempt).where(
            RateLimitAttempt.ip_address == ip_address,
            RateLimitAttempt.attempted_at >= window_start
        )
        result = await self.session.execute(stmt)
        return len(list(result.scalars().all()))

    async def record_failed_attempt(self, ip_address: str) -> None:
        """Record a failed login attempt from an IP address."""
        attempt = RateLimitAttempt(ip_address=ip_address)
        self.session.add(attempt)
        await self.session.flush()

    async def clear_attempts(self, ip_address: str) -> None:
        """Clear all failed login attempts from an IP address."""
        stmt = select(RateLimitAttempt).where(RateLimitAttempt.ip_address == ip_address)
        result = await self.session.execute(stmt)
        attempts = list(result.scalars().all())
        for attempt in attempts:
            await self.session.delete(attempt)
        await self.session.flush()

    async def prune_expired_attempts(self, window_minutes: int) -> None:
        """Delete rate limit attempts older than time window."""
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
        stmt = select(RateLimitAttempt).where(RateLimitAttempt.attempted_at < cutoff)
        result = await self.session.execute(stmt)
        attempts = list(result.scalars().all())
        for attempt in attempts:
            await self.session.delete(attempt)
        await self.session.flush()

