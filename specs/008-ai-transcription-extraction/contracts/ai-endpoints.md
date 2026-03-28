# API Contract: AI Transcription & Extraction Endpoints

**Module**: 008 — AI Transcription & Extraction Pipeline
**Base path**: `/api/ai`
**Authentication**: All endpoints require `Authorization: Bearer <jwt>` header. Unauthenticated requests return `401`.

---

## POST /api/ai/transcribe

**Purpose**: Accept a pre-normalized WAV audio file and return a raw Arabic transcription.

**Precondition**: Audio file must already be normalized to 16kHz mono WAV (Module 7 responsibility for direct callers).

### Request

```
POST /api/ai/transcribe
Content-Type: multipart/form-data
Authorization: Bearer <jwt>

file: <binary WAV audio file>
```

**Field**: `file` (required) — audio file, multipart upload. Maximum 25 MB.

### Responses

#### 200 OK — Transcription successful

```json
{
  "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"
}
```

#### 400 Bad Request — File validation error

```json
{
  "detail": "Invalid audio file: unable to process the provided file"
}
```

#### 401 Unauthorized — Missing or invalid JWT

```json
{
  "detail": "Not authenticated"
}
```

#### 413 Request Entity Too Large — File exceeds 25 MB

```json
{
  "detail": "Audio file exceeds maximum size of 25 MB"
}
```

#### 429 Too Many Requests — Rate limit hit after retries

```json
{
  "detail": "AI service rate limit exceeded. Please retry later."
}
```

#### 503 Service Unavailable — OpenAI API error after retries

```json
{
  "detail": "Transcription service temporarily unavailable"
}
```

---

## POST /api/ai/extract

**Purpose**: Accept a raw Arabic transcription string and return a structured expense object.

### Request

```
POST /api/ai/extract
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"
}
```

**Body fields**:

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `transcription` | string | Yes | Arabic text, minimum length 1 |

### Responses

#### 200 OK — Extraction successful

```json
{
  "amount": 35.0,
  "vendor": "KFC",
  "category": "Food & Beverage",
  "project": null,
  "notes": null
}
```

#### 200 OK — Partial extraction (ambiguous transcription)

```json
{
  "amount": 35.0,
  "vendor": "كنتاكي",
  "category": "Food & Beverage",
  "project": null,
  "notes": null
}
```

**Note**: Optional fields (`project`, `notes`) are `null` when absent in transcription. Category always maps to the allowed list; unrecognized values become `"Other"`.

**Allowed categories**: `Food & Beverage`, `Transport`, `Supplies`, `Venue`, `Equipment`, `Printing`, `Staff`, `Other`

#### 400 Bad Request — Empty or invalid transcription

```json
{
  "detail": "transcription must be a non-empty string"
}
```

#### 401 Unauthorized

```json
{
  "detail": "Not authenticated"
}
```

#### 422 Unprocessable Entity — AI returned invalid structure after retry

```json
{
  "detail": "Extraction failed: AI response missing required fields after retry"
}
```

#### 429 Too Many Requests

```json
{
  "detail": "AI service rate limit exceeded. Please retry later."
}
```

#### 503 Service Unavailable

```json
{
  "detail": "Extraction service temporarily unavailable"
}
```

---

## POST /api/ai/process

**Purpose**: One-shot endpoint. Accepts a raw audio file (any supported format), normalizes it internally, transcribes it, and extracts structured expense fields. Returns both the transcription and the structured expense in a single response.

### Request

```
POST /api/ai/process
Content-Type: multipart/form-data
Authorization: Bearer <jwt>

file: <binary audio file (any format)>
```

**Field**: `file` (required) — audio file, multipart upload. Maximum 25 MB. Any format supported by ffmpeg (mp4, webm, ogg, wav, etc.).

### Responses

#### 200 OK — Full success

```json
{
  "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه",
  "expense": {
    "amount": 35.0,
    "vendor": "KFC",
    "category": "Food & Beverage",
    "project": null,
    "notes": null
  },
  "extraction_error": null
}
```

#### 200 OK — Transcription succeeded, extraction failed (partial result)

```json
{
  "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه",
  "expense": null,
  "extraction_error": "Extraction failed: AI response missing required fields after retry"
}
```

**Critical**: HTTP 200 is returned even on extraction failure — the transcription is never lost. Callers MUST check `extraction_error` to determine partial failure.

#### 400 Bad Request — Audio normalization failed (unsupported format or corrupt file)

```json
{
  "detail": "Audio normalization failed: unsupported format or corrupt file"
}
```

Normalization failure terminates the pipeline — transcription and extraction are NOT attempted.

#### 401 Unauthorized

```json
{
  "detail": "Not authenticated"
}
```

#### 413 Request Entity Too Large — File exceeds 25 MB

```json
{
  "detail": "Audio file exceeds maximum size of 25 MB"
}
```

#### 429 Too Many Requests

```json
{
  "detail": "AI service rate limit exceeded. Please retry later."
}
```

#### 503 Service Unavailable

```json
{
  "detail": "AI service temporarily unavailable"
}
```

---

## Error Response Schema

All error responses follow FastAPI's standard `HTTPException` format:

```json
{
  "detail": "<human-readable error message>"
}
```

---

## Rate Limiting

All three endpoints share the same slowapi rate limiter (inherited from Module 7): **10 requests/minute per authenticated user**. The limit is applied per-user (by `employee_id` from JWT), not per IP.

---

## Context Injection Behavior (Informational)

The `/extract` and `/process` endpoints automatically query the database and inject up to 10 past corrections and 30 glossary entries into the AI prompt on every call. This is transparent to the caller and requires no request parameters. When the database tables are empty, the call proceeds normally with a base-only prompt.
