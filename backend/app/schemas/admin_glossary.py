from datetime import datetime

from pydantic import BaseModel, Field


class GlossaryCreateRequest(BaseModel):
    field_name: str = Field(..., min_length=1, max_length=50)
    canonical_value: str = Field(..., min_length=1, max_length=255)
    aliases: list[str] = []
    is_active: bool = True


class GlossaryUpdateRequest(BaseModel):
    canonical_value: str | None = Field(None, min_length=1, max_length=255)
    aliases: list[str] | None = None
    is_active: bool | None = None


class GlossaryListItem(BaseModel):
    id: int
    field_name: str
    canonical_value: str
    aliases: list[str]
    usage_count: int
    is_active: bool
    last_used_at: datetime | None = None


class GlossaryListResponse(BaseModel):
    entries: list[GlossaryListItem]
    total: int
    page: int
    size: int
