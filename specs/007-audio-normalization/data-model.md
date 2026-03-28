# Data Model: Audio Normalization Service

**Branch**: `007-audio-normalization` | **Date**: 2026-03-27

## Overview

This module introduces **no new database tables**. All data is transient — audio bytes flow in, normalized bytes flow out, and temporary files are cleaned up synchronously. This section documents the data flow, runtime entities, and Pydantic schema definitions.

---

## Data Flow

```
Client (multipart/form-data)
        │
        │  field: "audio" (binary, any MIME type, ≤ 25MB)
        │  header: Authorization: Bearer <JWT>
        ▼
┌─────────────────────────────┐
│  POST /api/audio/normalize  │
│  [rate limit: 10/min/user]  │
└──────────────┬──────────────┘
               │
               ├── Validate MIME type (audio/* required)
               ├── Validate size (≤ 25MB)
               │
               ▼
       tempfile.mkstemp → in_path
       Write upload bytes to in_path
               │
               ▼
┌─────────────────────────────┐
│    NormalizationService     │
│                             │
│  1. validate_stream(in)     │ → ffmpeg -f null probe
│  2. convert_to_wav(in, out) │ → ffmpeg 16kHz mono WAV
└──────────────┬──────────────┘
               │
               ├── Read output bytes from out_path
               ├── Cleanup: os.unlink(in_path), os.unlink(out_path)
               │
               ▼
Response(content=wav_bytes, media_type="audio/wav")
Content-Disposition: attachment; filename="normalized.wav"
```

---

## Runtime Entities (not persisted)

### AudioUpload

Represents the inbound multipart upload at the router layer.

| Field | Type | Constraint |
|-------|------|------------|
| `file` | `UploadFile` | FastAPI multipart field named `"audio"` |
| `content_type` | `str` | Must match `audio/*` pattern |
| `size_bytes` | `int` | Must be ≤ 26,214,400 (25 × 1024²) |

### NormalizedAudio

The output entity — a normalized WAV binary blob.

| Field | Type | Value |
|-------|------|-------|
| `content` | `bytes` | Signed 16-bit PCM WAV, 16kHz, mono |
| `media_type` | `str` | `"audio/wav"` |
| `filename` | `str` | `"normalized.wav"` |

### TempFileContext

The lifecycle of temporary files within a single request.

| Field | Type | Notes |
|-------|------|-------|
| `in_path` | `str` | Created by `tempfile.mkstemp(suffix=".audio")` |
| `out_path` | `str` | Created by `tempfile.mkstemp(suffix=".wav")` |
| `cleanup_guaranteed` | `bool` | Both paths deleted in `finally` block |

---

## Pydantic V2 Schemas

### NormalizationErrorResponse

Returned on all 4xx/5xx error paths.

```python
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
```

### FfmpegHealthStatus

Sub-object embedded in the existing `/health` response.

```python
class FfmpegHealthStatus(BaseModel):
    status: Literal["available", "unavailable"]
    version: str | None = None  # e.g. "ffmpeg version 6.1.1-3"
```

### Updated HealthResponse

Extends the existing `HealthResponse` in `app/routers/health.py`.

```python
class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded", "unhealthy"]
    database: Literal["connected", "disconnected"]
    ffmpeg: FfmpegHealthStatus                         # NEW
    version: str
    timestamp: str
```

---

## Observability Log Schema

Every normalization request emits one structured log event via structlog. Key fields:

| Field | Type | Present on |
|-------|------|-----------|
| `event` | `str` | Always (`"audio_normalized"` or `"audio_normalization_failed"`) |
| `employee_id` | `int` | Always |
| `input_mime_type` | `str` | Always |
| `input_size_bytes` | `int` | Always |
| `error_code` | `str` | Failure only |
| `conversion_duration_ms` | `float` | Success only |
| `output_size_bytes` | `int` | Success only |
| `ffmpeg_stderr` | `str` | Failure only (truncated to 500 chars) |

---

## Error Code → HTTP Status Mapping

| error_code | HTTP Status | Trigger |
|------------|-------------|---------|
| `FILE_TOO_LARGE` | 413 | `content_length > 25MB` |
| `UNSUPPORTED_FORMAT` | 415 | MIME type not `audio/*` |
| `CORRUPT_AUDIO` | 422 | ffmpeg probe exits non-zero |
| `CONVERSION_FAILED` | 502 | ffmpeg conversion exits non-zero |
| `CONVERSION_TIMEOUT` | 504 | `asyncio.TimeoutError` after 30s |
| `RATE_LIMIT_EXCEEDED` | 429 | slowapi limit exceeded |
