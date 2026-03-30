from datetime import datetime

from pydantic import BaseModel, Field


class EmployeeCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    pin: str = Field(..., min_length=4, max_length=4, pattern=r"^\d{4}$")
    is_admin: bool = False
    admin_password: str | None = Field(None, min_length=6)


class EmployeeUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    is_active: bool | None = None
    is_admin: bool | None = None
    new_pin: str | None = Field(None, min_length=4, max_length=4, pattern=r"^\d{4}$")
    admin_password: str | None = Field(None, min_length=6)


class EmployeeListItem(BaseModel):
    id: int
    name: str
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
    is_active: bool
    is_admin: bool
    expense_count: int = 0
    ai_cost_total: float = 0.0
    created_at: datetime
    updated_at: datetime


class EmployeeCreatedResponse(BaseModel):
    id: int
    name: str
    is_active: bool
    is_admin: bool
