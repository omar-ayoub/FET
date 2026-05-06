"""WebAuthn service for biometric authentication."""
from datetime import datetime, timedelta, timezone
import base64
import json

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
    AuthenticatorAttachment,
    ResidentKeyRequirement,
    PublicKeyCredentialDescriptor,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.employee import Employee
from app.models.webauthn_credential import WebAuthnCredential
from app.repositories.webauthn_repo import WebAuthnRepository
from app.repositories.auth_token_repo import AuthTokenRepository
import structlog

logger = structlog.get_logger(__name__)

CHALLENGE_TOKEN_TYPE = "webauthn_challenge"


def _challenge_to_hash(challenge_bytes: bytes) -> str:
    """Convert raw challenge bytes to the storage key (base64url, no padding)."""
    return base64.urlsafe_b64encode(challenge_bytes).rstrip(b"=").decode()


def _extract_challenge_from_client_data(client_data_json_b64: str) -> str:
    """
    Decode clientDataJSON (base64url) and return the challenge field as-is
    (base64url, no padding) — this matches what we stored as token_hash.
    """
    padding = 4 - len(client_data_json_b64) % 4
    padded = client_data_json_b64 + ("=" * (padding % 4))
    client_data = json.loads(base64.urlsafe_b64decode(padded))
    return client_data["challenge"].rstrip("=")


def _get_expected_origins() -> list[str]:
    """Return list of acceptable WebAuthn origins."""
    origins = []
    if settings.webauthn_origin:
        origins.append(settings.webauthn_origin)
    # Always allow localhost for development
    origins += ["http://localhost:5173", "http://localhost:8000", "http://127.0.0.1:5173"]
    return origins


class WebAuthnService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.webauthn_repo = WebAuthnRepository(session)
        self.token_repo = AuthTokenRepository(session)

    async def generate_registration_options(self, employee: Employee) -> dict:
        """Generate WebAuthn registration options and store challenge."""
        existing = await self.webauthn_repo.find_credentials_by_employee(employee.id)
        exclude_credentials = [
            PublicKeyCredentialDescriptor(id=cred.credential_id)
            for cred in existing
        ]

        options = generate_registration_options(
            rp_id=settings.webauthn_rp_id,
            rp_name=settings.webauthn_rp_name,
            user_id=str(employee.id).encode(),
            user_name=employee.email or str(employee.id),
            user_display_name=employee.name,
            authenticator_selection=AuthenticatorSelectionCriteria(
                authenticator_attachment=AuthenticatorAttachment.PLATFORM,
                resident_key=ResidentKeyRequirement.DISCOURAGED,
                user_verification=UserVerificationRequirement.PREFERRED,
            ),
            attestation=AttestationConveyancePreference.NONE,
            exclude_credentials=exclude_credentials or None,
        )

        # Store challenge keyed by its base64url representation
        challenge_hash = _challenge_to_hash(options.challenge)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
        await self.token_repo.create_auth_token(
            employee_id=employee.id,
            token_hash=challenge_hash,
            token_type=CHALLENGE_TOKEN_TYPE,
            expires_at=expires_at,
        )

        return {"options": options_to_json(options)}

    async def verify_registration(
        self,
        employee: Employee,
        credential_json: dict,
        device_name: str | None,
    ) -> WebAuthnCredential:
        """Verify WebAuthn registration response and store credential."""
        # Extract the challenge from clientDataJSON to find stored token
        client_data_b64 = credential_json.get("response", {}).get("clientDataJSON", "")
        challenge_hash = _extract_challenge_from_client_data(client_data_b64)

        stored_token = await self.token_repo.find_auth_token_by_hash(
            challenge_hash, CHALLENGE_TOKEN_TYPE
        )
        if not stored_token:
            raise ValueError("Challenge not found or expired")
        if stored_token.expires_at < datetime.now(timezone.utc):
            raise ValueError("Challenge expired")
        if stored_token.employee_id != employee.id:
            raise ValueError("Challenge mismatch")

        # Recover the original challenge bytes
        expected_challenge = base64.urlsafe_b64decode(challenge_hash + "==")

        # Verify against each acceptable origin
        verification = None
        errors = []
        for origin in _get_expected_origins():
            try:
                verification = verify_registration_response(
                    credential=credential_json,
                    expected_challenge=expected_challenge,
                    expected_rp_id=settings.webauthn_rp_id,
                    expected_origin=origin,
                    require_user_verification=False,
                )
                break
            except Exception as e:
                errors.append(f"{origin}: {e}")

        if verification is None:
            logger.error("webauthn_registration_verify_failed", errors=errors)
            raise ValueError("Registration verification failed")

        # Consume the challenge token
        await self.token_repo.consume_auth_token(stored_token.id)

        credential = await self.webauthn_repo.create_credential(
            employee_id=employee.id,
            credential_id_bytes=verification.credential_id,
            public_key_bytes=verification.credential_public_key,
            sign_count=verification.sign_count,
            device_name=device_name,
        )

        logger.info(
            "webauthn_credential_registered",
            employee_id=employee.id,
            device_name=device_name,
        )
        return credential

    async def generate_authentication_options(self, email: str) -> dict:
        """Generate WebAuthn authentication options for a user."""
        employee = await self.token_repo.find_employee_by_email(email)
        if not employee:
            raise ValueError("Employee not found")

        credentials = await self.webauthn_repo.find_credentials_by_employee(employee.id)
        if not credentials:
            raise ValueError("No credentials registered")

        allow_credentials = [
            PublicKeyCredentialDescriptor(id=cred.credential_id)
            for cred in credentials
        ]

        options = generate_authentication_options(
            rp_id=settings.webauthn_rp_id,
            allow_credentials=allow_credentials,
            user_verification=UserVerificationRequirement.PREFERRED,
        )

        challenge_hash = _challenge_to_hash(options.challenge)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
        await self.token_repo.create_auth_token(
            employee_id=employee.id,
            token_hash=challenge_hash,
            token_type=CHALLENGE_TOKEN_TYPE,
            expires_at=expires_at,
        )

        return {"options": options_to_json(options)}

    async def verify_authentication(self, email: str, credential_json: dict) -> Employee:
        """Verify WebAuthn authentication response and return the employee."""
        employee = await self.token_repo.find_employee_by_email(email)
        if not employee:
            raise ValueError("Employee not found")

        # Find stored challenge
        client_data_b64 = credential_json.get("response", {}).get("clientDataJSON", "")
        challenge_hash = _extract_challenge_from_client_data(client_data_b64)

        stored_token = await self.token_repo.find_auth_token_by_hash(
            challenge_hash, CHALLENGE_TOKEN_TYPE
        )
        if not stored_token:
            raise ValueError("Challenge not found or expired")
        if stored_token.expires_at < datetime.now(timezone.utc):
            raise ValueError("Challenge expired")
        if stored_token.employee_id != employee.id:
            raise ValueError("Challenge mismatch")

        expected_challenge = base64.urlsafe_b64decode(challenge_hash + "==")

        # Find the credential being used
        from webauthn.helpers.base64url_to_bytes import base64url_to_bytes
        credential_id_bytes = base64url_to_bytes(credential_json.get("id", ""))
        stored_cred = await self.webauthn_repo.find_credential_by_id(credential_id_bytes)

        if not stored_cred or stored_cred.employee_id != employee.id:
            raise ValueError("Credential not found or does not belong to this account")

        # Verify against each acceptable origin
        verification = None
        errors = []
        for origin in _get_expected_origins():
            try:
                verification = verify_authentication_response(
                    credential=credential_json,
                    expected_challenge=expected_challenge,
                    expected_rp_id=settings.webauthn_rp_id,
                    expected_origin=origin,
                    credential_public_key=stored_cred.public_key,
                    credential_current_sign_count=stored_cred.sign_count,
                    require_user_verification=False,
                )
                break
            except Exception as e:
                errors.append(f"{origin}: {e}")

        if verification is None:
            logger.error("webauthn_authentication_verify_failed", errors=errors)
            raise ValueError("Authentication verification failed")

        # Consume challenge and update sign count
        await self.token_repo.consume_auth_token(stored_token.id)
        await self.webauthn_repo.update_sign_count(
            credential_id_bytes,
            verification.new_sign_count,
            datetime.now(timezone.utc),
        )

        logger.info("webauthn_authentication_success", employee_id=employee.id)
        return employee
