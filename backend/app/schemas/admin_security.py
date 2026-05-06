from datetime import datetime

from pydantic import BaseModel


class RateLimitEntry(BaseModel):
    ip_address: str
    attempt_count: int
    latest_attempt: datetime


class RateLimitListResponse(BaseModel):
    lockouts: list[RateLimitEntry]


class AuditLogEntry(BaseModel):
    id: int
    admin_id: int | None = None
    admin_name: str | None = None
    action: str
    target_type: str
    target_id: str | None = None
    old_value: dict | None = None
    new_value: dict | None = None
    ip_address: str | None = None
    created_at: datetime


class AuditLogResponse(BaseModel):
    entries: list[AuditLogEntry]
    total: int
    page: int
    size: int


class SystemStatsResponse(BaseModel):
    total_employees: int
    active_employees: int
    total_expenses: int
    total_glossary_entries: int
    total_corrections: int
    total_ai_calls: int
    total_ai_cost_usd: float
