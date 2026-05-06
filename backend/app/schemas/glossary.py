from pydantic import BaseModel, Field
from datetime import datetime


class GlossaryEntrySync(BaseModel):
    field_name: str
    canonical_value: str
    aliases: list[str] = Field(default_factory=list)
    usage_count: int = Field(ge=0)
    last_used_at: datetime


class GlossarySyncRequest(BaseModel):
    entries: list[GlossaryEntrySync]


class GlossarySyncResponse(BaseModel):
    merged_count: int
    created_count: int
