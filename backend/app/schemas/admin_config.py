from typing import Any

from pydantic import BaseModel


class ConfigEntry(BaseModel):
    id: int
    config_key: str
    config_value: Any
    description: str | None = None
    category: str
    updated_by: int | None = None
    updated_at: str | None = None


class ConfigListResponse(BaseModel):
    configs: list[ConfigEntry]
    total: int


class ConfigUpdate(BaseModel):
    config_value: Any


class ClientConfig(BaseModel):
    """Public-facing config returned to the frontend."""
    allowed_categories: list[str]
    camera_capture_enabled: bool = True
    own_money_toggle_enabled: bool = True
    status_labels_default: bool = False
    default_language: str = "ar"
    default_theme: str = "system"
    max_recording_duration_seconds: int = 120
    sync_max_retries: int = 10
    auto_purge_days: int = 30
