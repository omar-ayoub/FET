from datetime import datetime

from pydantic import BaseModel


class AdminExpenseListItem(BaseModel):
    id: int
    device_uuid: str
    employee_id: int
    employee_name: str | None = None
    amount: float | None = None
    currency: str = "EGP"
    vendor: str | None = None
    category: str | None = None
    project: str | None = None
    status: str
    raw_transcription: str | None = None
    created_at: datetime


class AdminExpenseListResponse(BaseModel):
    expenses: list[AdminExpenseListItem]
    total: int
    page: int
    size: int


class CorrectionDetail(BaseModel):
    field_name: str
    ai_value: str | None = None
    human_value: str | None = None
    created_at: datetime


class AdminExpenseDetail(BaseModel):
    id: int
    device_uuid: str
    employee_id: int
    employee_name: str | None = None
    amount: float | None = None
    currency: str = "EGP"
    vendor: str | None = None
    category: str | None = None
    project: str | None = None
    notes: str | None = None
    status: str
    raw_transcription: str | None = None
    audio_path: str | None = None
    image_path: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    location_accuracy: float | None = None
    location_captured_at: datetime | None = None
    corrections: list[CorrectionDetail] = []
    created_at: datetime
    updated_at: datetime


class ExpenseStatusUpdate(BaseModel):
    status: str


class ExpenseStatsResponse(BaseModel):
    total_count: int
    by_status: dict[str, int]
    total_amount: float
