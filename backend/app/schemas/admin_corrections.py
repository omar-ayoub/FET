from datetime import datetime

from pydantic import BaseModel


class CorrectionListItem(BaseModel):
    id: int
    expense_device_uuid: str
    field_name: str
    ai_value: str | None = None
    human_value: str | None = None
    employee_id: int
    employee_name: str | None = None
    created_at: datetime


class CorrectionListResponse(BaseModel):
    corrections: list[CorrectionListItem]
    total: int
    page: int
    size: int


class CorrectionPattern(BaseModel):
    field_name: str
    ai_value: str
    human_value: str
    frequency: int


class CorrectionPatternsResponse(BaseModel):
    patterns: list[CorrectionPattern]
