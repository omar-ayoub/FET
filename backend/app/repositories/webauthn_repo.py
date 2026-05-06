from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.webauthn_credential import WebAuthnCredential


class WebAuthnRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_credential(
        self,
        employee_id: int,
        credential_id_bytes: bytes,
        public_key_bytes: bytes,
        sign_count: int,
        device_name: str | None,
    ) -> WebAuthnCredential:
        """Create a new WebAuthn credential for an employee."""
        credential = WebAuthnCredential(
            employee_id=employee_id,
            credential_id=credential_id_bytes,
            public_key=public_key_bytes,
            sign_count=sign_count,
            device_name=device_name,
        )
        self.session.add(credential)
        await self.session.flush()
        return credential

    async def find_credentials_by_employee(
        self, employee_id: int
    ) -> list[WebAuthnCredential]:
        """Find all WebAuthn credentials for an employee."""
        stmt = select(WebAuthnCredential).where(
            WebAuthnCredential.employee_id == employee_id
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def find_credential_by_id(
        self, credential_id_bytes: bytes
    ) -> WebAuthnCredential | None:
        """Find a WebAuthn credential by its ID."""
        stmt = select(WebAuthnCredential).where(
            WebAuthnCredential.credential_id == credential_id_bytes
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def update_sign_count(
        self,
        credential_id_bytes: bytes,
        new_count: int,
        last_used_at: object,
    ) -> None:
        """Update the sign count and last used timestamp for a credential."""
        stmt = select(WebAuthnCredential).where(
            WebAuthnCredential.credential_id == credential_id_bytes
        )
        result = await self.session.execute(stmt)
        credential = result.scalar_one_or_none()
        if credential:
            credential.sign_count = new_count
            credential.last_used_at = last_used_at
            await self.session.flush()

    async def delete_credentials_for_employee(self, employee_id: int) -> None:
        """Delete all WebAuthn credentials for an employee."""
        stmt = select(WebAuthnCredential).where(
            WebAuthnCredential.employee_id == employee_id
        )
        result = await self.session.execute(stmt)
        credentials = list(result.scalars().all())
        for credential in credentials:
            await self.session.delete(credential)
        await self.session.flush()

    async def delete_credential(
        self, credential_id_bytes: bytes, employee_id: int
    ) -> bool:
        """Delete a specific WebAuthn credential for an employee."""
        stmt = select(WebAuthnCredential).where(
            WebAuthnCredential.credential_id == credential_id_bytes,
            WebAuthnCredential.employee_id == employee_id,
        )
        result = await self.session.execute(stmt)
        credential = result.scalar_one_or_none()
        if credential:
            await self.session.delete(credential)
            await self.session.flush()
            return True
        return False
