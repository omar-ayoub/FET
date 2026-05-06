from pydantic import BaseModel
from datetime import datetime


class CorrectionItem(BaseModel):
    expense_device_uuid: str
    field_name: str
    ai_value: str
    human_value: str
    created_at: datetime


class BatchCorrectionsRequest(BaseModel):
    corrections: list[CorrectionItem]


class BatchCorrectionsResponse(BaseModel):
    synced_count: int
    skipped_count: int
