from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class IntegrationKeyCreate(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    expires_at: datetime | None = None


class IntegrationKeyCreated(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    label: str
    raw_key: str
    key_prefix: str
    created_at: datetime
    expires_at: datetime | None


class IntegrationKeyPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    label: str
    key_prefix: str
    created_at: datetime
    expires_at: datetime | None
    last_used_at: datetime | None
    revoked_at: datetime | None
    request_count: int
    is_active: bool


class CorrectionRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    field_name: str
    ai_value: str | None
    human_value: str | None
    corrected_at: datetime


class AiUsageRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    transcription_model: str | None
    extraction_model: str | None
    prompt_tokens: int | None
    completion_tokens: int | None


class EmployeeRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class ExpenseIntegrationRecord(BaseModel):
    uuid: str
    created_at: datetime
    updated_at: datetime | None
    synced_at: datetime | None
    employee: EmployeeRef
    amount: float | None
    currency: str | None
    vendor: str | None
    category: str | None
    notes: str | None
    own_money: bool | None
    status: str
    raw_transcription: str | None
    ai_extracted: dict | None
    corrections_count: int
    corrections: list[CorrectionRecord]
    ai_usage: AiUsageRecord | None
    audio_url: str | None
    image_url: str | None
    latitude: float | None = None
    longitude: float | None = None
    location_accuracy: float | None = None
    location_captured_at: datetime | None = None


class IntegrationExpenseList(BaseModel):
    items: list[ExpenseIntegrationRecord]
    next_cursor: str | None
    total: int
