from pydantic import BaseModel, Field


class AdminLoginRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=4, pattern=r"^\d{4}$")
    password: str = Field(..., min_length=6)


class AdminLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    employee_id: int
    employee_name: str
    is_admin: bool = True
    expires_in: int
