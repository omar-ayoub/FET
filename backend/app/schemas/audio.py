from typing import Literal

from pydantic import BaseModel, ConfigDict


class NormalizationErrorResponse(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    error_code: Literal[
        "FILE_TOO_LARGE",
        "UNSUPPORTED_FORMAT",
        "CORRUPT_AUDIO",
        "CONVERSION_FAILED",
        "CONVERSION_TIMEOUT",
        "RATE_LIMIT_EXCEEDED",
    ]
    detail: str
    ffmpeg_stderr: str | None = None


class FfmpegHealthStatus(BaseModel):
    status: Literal["available", "unavailable"]
    version: str | None = None
