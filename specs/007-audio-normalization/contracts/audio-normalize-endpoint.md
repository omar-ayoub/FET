# Contract: Audio Normalization Endpoint

**Feature**: 007-audio-normalization | **Date**: 2026-03-27

---

## POST /api/audio/normalize

Accepts a multipart audio upload of any format, validates it, and returns a 16kHz mono WAV binary.

### Authentication

```
Authorization: Bearer <JWT>
```

Required. JWT issued by `POST /auth/login`. Returns `401` if missing or invalid.

### Rate Limit

10 requests per minute per authenticated user. Returns `429` if exceeded.

### Request

```
POST /api/audio/normalize
Content-Type: multipart/form-data
Authorization: Bearer <token>
```

| Form Field | Type | Required | Constraints |
|------------|------|----------|-------------|
| `audio` | binary file | Yes | Any MIME type; ≤ 25MB; must be a decodable audio stream |

### Successful Response

```
HTTP/1.1 200 OK
Content-Type: audio/wav
Content-Disposition: attachment; filename="normalized.wav"

<binary WAV data>
```

The response body is a valid WAV file with:
- Sample rate: 16,000 Hz
- Channels: 1 (mono)
- Codec: PCM signed 16-bit little-endian (`pcm_s16le`)

### Error Responses

All error responses share the following JSON schema:

```json
{
  "error_code": "<CODE>",
  "detail": "<human-readable message>",
  "ffmpeg_stderr": "<optional diagnostic output>"
}
```

| HTTP Status | error_code | Trigger |
|-------------|------------|---------|
| `400` | — | Missing `audio` field in form data |
| `401` | — | Missing or invalid JWT |
| `413` | `FILE_TOO_LARGE` | Audio file exceeds 25MB |
| `415` | `UNSUPPORTED_FORMAT` | MIME type is not `audio/*` |
| `422` | `CORRUPT_AUDIO` | File is not a decodable audio stream |
| `429` | `RATE_LIMIT_EXCEEDED` | More than 10 requests/minute for this user |
| `502` | `CONVERSION_FAILED` | ffmpeg exited non-zero during conversion |
| `504` | `CONVERSION_TIMEOUT` | Conversion exceeded 30-second hard limit |

### Example: Successful Request

```bash
curl -X POST https://api.example.com/api/audio/normalize \
  -H "Authorization: Bearer eyJ..." \
  -F "audio=@recording.m4a" \
  --output normalized.wav
```

### Example: Error Response (file too large)

```json
{
  "error_code": "FILE_TOO_LARGE",
  "detail": "Audio file exceeds the 25MB limit. Received: 31,457,280 bytes.",
  "ffmpeg_stderr": null
}
```

### Example: Error Response (corrupt audio)

```json
{
  "error_code": "CORRUPT_AUDIO",
  "detail": "The submitted file could not be decoded as audio.",
  "ffmpeg_stderr": "Invalid data found when processing input"
}
```

---

## GET /health (extended)

The existing health endpoint is extended with an `ffmpeg` sub-object.

### Response Schema (updated)

```json
{
  "status": "healthy" | "degraded" | "unhealthy",
  "database": "connected" | "disconnected",
  "ffmpeg": {
    "status": "available" | "unavailable",
    "version": "ffmpeg version 6.1.1-3 ..." | null
  },
  "version": "0.1.0",
  "timestamp": "2026-03-27T10:00:00Z"
}
```

### Status Rules

| database | ffmpeg | Overall status |
|----------|--------|----------------|
| connected | available | `healthy` |
| connected | unavailable | `degraded` |
| disconnected | available | `degraded` |
| disconnected | unavailable | `unhealthy` |

### HTTP Status

- `200` when `status` is `healthy` or `degraded`
- `503` when `status` is `unhealthy`
