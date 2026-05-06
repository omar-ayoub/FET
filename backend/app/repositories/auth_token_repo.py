from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.employee import Employee
from app.models.auth_token import AuthToken


class AuthTokenRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def find_employee_by_email(self, email: str) -> Employee | None:
        """Find an employee by email address (case-insensitive)."""
        stmt = select(Employee).where(
            Employee.email == email.lower()
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create_auth_token(
        self,
        employee_id: int,
        token_hash: str,
        token_type: str,
        expires_at: object,
        session: AsyncSession | None = None
    ) -> AuthToken:
        """Create a new auth token for an employee."""
        # Invalidate prior same-type token for same employee
        stmt = select(AuthToken).where(
            and_(
                AuthToken.employee_id == employee_id,
                AuthToken.token_type == token_type,
                AuthToken.used_at.is_(None)
            )
        )
        result = await self.session.execute(stmt)
        old_token = result.scalar_one_or_none()
        if old_token:
            await self.session.delete(old_token)

        token = AuthToken(
            employee_id=employee_id,
            token_hash=token_hash,
            token_type=token_type,
            expires_at=expires_at
        )
        self.session.add(token)
        await self.session.flush()
        return token

    async def find_auth_token_by_hash(
        self,
        token_hash: str,
        token_type: str
    ) -> AuthToken | None:
        """Find an unused auth token by hash and type."""
        stmt = select(AuthToken).where(
            and_(
                AuthToken.token_hash == token_hash,
                AuthToken.token_type == token_type,
                AuthToken.used_at.is_(None)
            )
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def consume_auth_token(self, token_id: int) -> None:
        """Mark a token as consumed (used)."""
        stmt = select(AuthToken).where(AuthToken.id == token_id)
        result = await self.session.execute(stmt)
        token = result.scalar_one_or_none()
        if token:
            from datetime import datetime, timezone
            token.used_at = datetime.now(timezone.utc)
            await self.session.flush()

    async def invalidate_tokens_for_employee(
        self,
        employee_id: int,
        token_type: str
    ) -> None:
        """Invalidate all tokens of a specific type for an employee."""
        from datetime import datetime, timezone
        stmt = select(AuthToken).where(
            and_(
                AuthToken.employee_id == employee_id,
                AuthToken.token_type == token_type,
                AuthToken.used_at.is_(None)
            )
        )
        result = await self.session.execute(stmt)
        tokens = list(result.scalars().all())
        for token in tokens:
            token.used_at = datetime.now(timezone.utc)
        await self.session.flush()
