from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class EmployeeCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6)
    pin: str | None = Field(None, min_length=4, max_length=4, pattern=r"^\d{4}$")
    is_admin: bool = False
    admin_password: str | None = Field(None, min_length=6)
    notify_email: Optional[EmailStr] = None  # personal email to send credentials to


class EmployeeUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    is_active: bool | None = None
    is_admin: bool | None = None
    new_pin: str | None = Field(None, min_length=4, max_length=4, pattern=r"^\d{4}$")
    new_password: str | None = Field(None, min_length=6)
    admin_password: str | None = Field(None, min_length=6)
    notify_email: Optional[EmailStr] = None  # personal email to send updated credentials to


class EmployeeListItem(BaseModel):
    id: int
    name: str
    email: str | None = None
    is_active: bool
    is_admin: bool
    expense_count: int = 0
    ai_cost_total: float = 0.0
    created_at: datetime


class EmployeeListResponse(BaseModel):
    employees: list[EmployeeListItem]
    total: int


class EmployeeDetail(BaseModel):
    id: int
    name: str
    email: str | None = None
    is_active: bool
    is_admin: bool
    expense_count: int = 0
    ai_cost_total: float = 0.0
    created_at: datetime
    updated_at: datetime


class EmployeeCreatedResponse(BaseModel):
    id: int
    name: str
    email: str | None = None
    is_active: bool
    is_admin: bool
    credentials_email_sent: bool = False
