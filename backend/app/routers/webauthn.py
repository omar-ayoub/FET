"""WebAuthn authentication endpoints for biometric login."""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services.webauthn_service import WebAuthnService
from app.dependencies.auth import get_current_employee

router = APIRouter(prefix="/auth/webauthn", tags=["webauthn"])


class WebAuthnRegistrationBeginRequest(BaseModel):
    pass


class WebAuthnRegistrationCompleteRequest(BaseModel):
    credential: dict
    device_name: str | None = None


class WebAuthnAuthenticationBeginRequest(BaseModel):
    email: EmailStr


class WebAuthnAuthenticationCompleteRequest(BaseModel):
    email: EmailStr
    credential: dict


class WebAuthnCredentialDeleteRequest(BaseModel):
    credential_id: str


@router.post("/register/begin")
async def webauthn_register_begin(
    session: AsyncSession = Depends(get_db),
    current_employee=Depends(get_current_employee),
):
    """Generate WebAuthn registration options for the current user."""
    try:
        service = WebAuthnService(session)
        result = await service.generate_registration_options(current_employee)
        await session.commit()
        return {"options": result["options"]}
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to generate registration options: {str(e)}",
        )


@router.post("/register/complete", status_code=201)
async def webauthn_register_complete(
    request: WebAuthnRegistrationCompleteRequest,
    session: AsyncSession = Depends(get_db),
    current_employee=Depends(get_current_employee),
):
    """Complete WebAuthn registration and store credential."""
    try:
        service = WebAuthnService(session)
        credential = await service.verify_registration(
            current_employee,
            request.credential,
            request.device_name,
        )
        await session.commit()
        return {"credential_id": credential.id}
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to verify registration: {str(e)}",
        )


@router.post("/authenticate/begin")
async def webauthn_authenticate_begin(
    request: WebAuthnAuthenticationBeginRequest,
    session: AsyncSession = Depends(get_db),
):
    """Generate WebAuthn authentication options for a user."""
    try:
        service = WebAuthnService(session)
        result = await service.generate_authentication_options(request.email)
        await session.commit()
        return {"options": result["options"]}
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No biometric credentials registered for this account",
        )
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to generate authentication options: {str(e)}",
        )


@router.post("/authenticate/complete")
async def webauthn_authenticate_complete(
    request: WebAuthnAuthenticationCompleteRequest,
    session: AsyncSession = Depends(get_db),
):
    """Complete WebAuthn authentication and return JWT token."""
    try:
        from app.services.auth import AuthService

        webauthn_service = WebAuthnService(session)
        employee = await webauthn_service.verify_authentication(
            request.email, request.credential
        )

        auth_service = AuthService(session)
        token = auth_service.create_token(employee, admin=employee.is_admin)
        await session.commit()

        return {
            "access_token": token,
            "token_type": "bearer",
            "employee_id": employee.id,
            "employee_name": employee.name,
            "is_admin": employee.is_admin,
            "expires_in": 3600 * (
                auth_service.RATE_LIMIT_ATTEMPTS if employee.is_admin else 1
            ),
        }
    except ValueError as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
        )
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Authentication failed: {str(e)}",
        )


@router.delete("/credentials/{credential_id}")
async def webauthn_delete_credential(
    credential_id: str,
    session: AsyncSession = Depends(get_db),
    current_employee=Depends(get_current_employee),
):
    """Delete a WebAuthn credential for the current user."""
    try:
        import base64

        credential_id_bytes = base64.b64decode(credential_id)
        service = WebAuthnRepository(session)
        deleted = await service.delete_credential(
            credential_id_bytes, current_employee.id
        )

        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Credential not found",
            )

        await session.commit()
        return {"status": "deleted"}
    except HTTPException:
        raise
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to delete credential: {str(e)}",
        )


# Import here to avoid circular imports
from app.repositories.webauthn_repo import WebAuthnRepository
