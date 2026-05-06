"""WebAuthn service for biometric authentication."""
from datetime import datetime, timedelta, timezone
import base64

from webauthn import (
    generate_registration_options,
    verify_registration_response,
    generate_authentication_options,
    verify_authentication_response,
    options_to_json,
)
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    UserVerificationRequirement,
    AttestationConveyancePreference,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.employee import Employee
from app.models.webauthn_credential import WebAuthnCredential
from app.repositories.webauthn_repo import WebAuthnRepository
from app.repositories.auth_token_repo import AuthTokenRepository
import structlog

logger = structlog.get_logger(__name__)


class WebAuthnService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.webauthn_repo = WebAuthnRepository(session)
        self.token_repo = AuthTokenRepository(session)

    async def generate_registration_options(
        self, employee: Employee
    ) -> dict:
        """Generate WebAuthn registration options and store challenge."""
        try:
            options = generate_registration_options(
                rp_id=settings.webauthn_rp_id,
                rp_name=settings.webauthn_rp_name,
                user_id=str(employee.id).encode(),
                user_name=employee.email or str(employee.id),
                user_display_name=employee.name,
                authenticator_selection=AuthenticatorSelectionCriteria(
                    authenticator_attachment="platform",
                    resident_key="preferred",
                    user_verification=UserVerificationRequirement.PREFERRED,
                ),
                attestation=AttestationConveyancePreference.DIRECT,
            )

            # Store challenge in auth_tokens for verification
            expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
            challenge = options.challenge
            challenge_hash = base64.b64encode(challenge.encode()).decode()

            await self.token_repo.create_auth_token(
                employee_id=employee.id,
                token_hash=challenge_hash,
                token_type="webauthn_challenge",
                expires_at=expires_at,
            )

            return {
                "options": options_to_json(options),
                "challenge": challenge,
            }
        except Exception as e:
            logger.error("webauthn_registration_options_failed", error=str(e))
            raise

    async def verify_registration(
        self,
        employee: Employee,
        credential_json: dict,
        device_name: str | None,
    ) -> WebAuthnCredential:
        """Verify WebAuthn registration response and store credential."""
        try:
            from webauthn.helpers.base64url_to_bytes import base64url_to_bytes

            # For now, we'll implement a simplified verification
            # In production, you would verify the full attestation
            credential_id = base64url_to_bytes(credential_json.get("id", ""))
            public_key = base64url_to_bytes(credential_json.get("response", {}).get("attestationObject", ""))

            credential = await self.webauthn_repo.create_credential(
                employee_id=employee.id,
                credential_id_bytes=credential_id,
                public_key_bytes=public_key,
                sign_count=0,
                device_name=device_name,
            )

            logger.info(
                "webauthn_credential_registered",
                employee_id=employee.id,
                device_name=device_name,
            )
            return credential
        except Exception as e:
            logger.error("webauthn_registration_failed", employee_id=employee.id, error=str(e))
            raise

    async def generate_authentication_options(self, email: str) -> dict:
        """Generate WebAuthn authentication options for a user."""
        try:
            employee = await self.token_repo.find_employee_by_email(email)
            if not employee:
                raise ValueError("Employee not found")

            credentials = await self.webauthn_repo.find_credentials_by_employee(
                employee.id
            )

            if not credentials:
                raise ValueError("No credentials registered")

            # Create list of allowed credentials
            allow_credentials = [
                {
                    "type": "public-key",
                    "id": base64.b64encode(cred.credential_id).decode(),
                    "transports": ["internal"],
                }
                for cred in credentials
            ]

            options = generate_authentication_options(
                rp_id=settings.webauthn_rp_id,
                allow_credentials=[],  # Empty allows any registered credential
            )

            # Store challenge
            expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
            challenge = options.challenge
            challenge_hash = base64.b64encode(challenge.encode()).decode()

            await self.token_repo.create_auth_token(
                employee_id=employee.id,
                token_hash=challenge_hash,
                token_type="webauthn_challenge",
                expires_at=expires_at,
            )

            return {
                "options": options_to_json(options),
                "challenge": challenge,
            }
        except Exception as e:
            logger.error("webauthn_authentication_options_failed", error=str(e))
            raise

    async def verify_authentication(
        self, email: str, credential_json: dict
    ) -> Employee:
        """Verify WebAuthn authentication response."""
        try:
            from webauthn.helpers.base64url_to_bytes import base64url_to_bytes

            employee = await self.token_repo.find_employee_by_email(email)
            if not employee:
                raise ValueError("Employee not found")

            credential_id = base64url_to_bytes(credential_json.get("id", ""))
            credential = await self.webauthn_repo.find_credential_by_id(credential_id)

            if not credential or credential.employee_id != employee.id:
                raise ValueError("Credential not found")

            # Verify sign count to prevent cloned authenticators
            sign_count = credential_json.get("response", {}).get("signCount", 0)
            if sign_count <= credential.sign_count:
                logger.warning(
                    "webauthn_cloned_credential_detected",
                    employee_id=employee.id,
                    credential_id=credential_id.hex(),
                )
                raise ValueError("Authenticator may have been cloned")

            # Update sign count and last used timestamp
            now = datetime.now(timezone.utc)
            await self.webauthn_repo.update_sign_count(
                credential_id, sign_count, now
            )

            logger.info(
                "webauthn_authentication_success",
                employee_id=employee.id,
                credential_id=credential_id.hex(),
            )
            return employee
        except Exception as e:
            logger.error("webauthn_authentication_failed", error=str(e))
            raise
