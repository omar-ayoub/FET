from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime


class ExpenseUploadMetadata(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    
    device_uuid: str
    employee_id: int
    amount: float | None = None
    currency: str | None = "EGP"
    vendor: str | None = None
    category: str | None = None
    project: str | None = None
    notes: str | None = None
    raw_transcription: str | None = None
    created_at: datetime


class ExpenseUploadResponse(BaseModel):
    id: int
    device_uuid: str
    status: str
    created: bool
