from typing import Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="PILLARS_",
        case_sensitive=False,
        extra="ignore",
    )

    database_url: str
    secret_key: str
    jwt_expiry_hours: int = 8
    admin_jwt_expiry_hours: int = 4
    db_pool_size: int = 5
    db_max_overflow: int = 15
    log_level: str = "INFO"
    app_version: str = "0.1.0"
    environment: str = "development"
    openai_api_key: str
    openai_max_retries: int = 3
    ai_max_file_size_mb: int = 25
    mail_server: str = ""
    mail_port: Optional[int] = 587
    mail_username: str = ""
    mail_password: str = ""
    mail_from: str = ""
    mail_from_name: str = "Pillars Voice Ops"
    app_url: str = ""
    webauthn_rp_id: str = ""
    webauthn_rp_name: str = "Pillars Voice Ops"
    webauthn_origin: str = ""
    allowed_origins: str = ""  # comma-separated list of allowed CORS origins (empty = same-origin only)
    trusted_proxy_ips: str = ""  # comma-separated list of trusted proxy IPs for X-Forwarded-For
    auth_setup_token_expiry_hours: int = 72
    auth_reset_token_expiry_hours: int = 1
    auth_lockout_threshold: int = 10

    @field_validator("db_pool_size")
    @classmethod
    def validate_pool_size(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("DB_POOL_SIZE must be greater than 0")
        return v

    @field_validator("db_max_overflow")
    @classmethod
    def validate_max_overflow(cls, v: int) -> int:
        if v < 0:
            raise ValueError("DB_MAX_OVERFLOW must be non-negative")
        return v

    @field_validator("jwt_expiry_hours")
    @classmethod
    def validate_jwt_expiry(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("JWT_EXPIRY_HOURS must be greater than 0")
        return v

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


settings = Settings()
