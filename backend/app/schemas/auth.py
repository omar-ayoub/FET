from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=4, pattern=r"^\d{4}$")


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    employee_id: int
    employee_name: str
    expires_in: int


class TokenVerifyResponse(BaseModel):
    valid: bool
    employee_id: Optional[int] = None
    employee_name: Optional[str] = None


class AuthErrorResponse(BaseModel):
    detail: str
    retry_after: Optional[int] = None
