# API Surface: Third-Party Integration API

**Feature**: 003-third-party-integration-api
**Date**: 2026-05-05

---

## Authentication

All integration endpoints (prefix `/api/integration/v1/`) require:

```
Authorization: Bearer <raw_api_key>
```

The server hashes the key (SHA-256) and looks it up in `integration_api_keys`. Timing-safe comparison via `hmac.compare_digest`. Any failure → `401` with a generic message.

Admin key-management endpoints use the existing admin JWT (`Authorization: Bearer <admin_jwt>`).

---

## New Integration Endpoints

### `GET /api/integration/v1/expenses`

Returns a paginated list of expenses with server-side status `completed`.

**Query parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `since` | ISO 8601 timestamp | — | Return records with `updated_at >= since` |
| `page_size` | integer 1–200 | 50 | Records per page |
| `cursor` | string (opaque) | — | Pagination token from previous response's `next_cursor` |

**Validation**: `since` must be a valid ISO 8601 datetime; `page_size` must be 1–200 (422 on violation); `cursor` must be a valid base64url token (422 if malformed, 400 if expired).

**Response** `200`:
```json
{
  "items": [<ExpenseIntegrationRecord>, ...],
  "next_cursor": "eyJ...",
  "total": 142
}
```

**Response headers** (all responses): `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security: max-age=31536000`

**Errors**:
| Status | Condition |
|--------|-----------|
| 401 | Missing, invalid, expired, or revoked API key |
| 422 | Invalid `since` format or `page_size` out of range |
| 429 | Rate limit exceeded — `Retry-After: <seconds>` included |

---

### `GET /api/integration/v1/expenses/{uuid}`

Returns a single expense record by device UUID.

**Path parameter**: `uuid` — must be a well-formed UUID v4 (422 if malformed).

**Response** `200`: Single `ExpenseIntegrationRecord` object (see schema below).

**Errors**:
| Status | Condition |
|--------|-----------|
| 401 | Invalid or revoked key |
| 404 | Expense not found OR not in `completed` status (intentionally ambiguous — prevents existence enumeration) |
| 422 | Malformed UUID |
| 429 | Rate limit exceeded |

---

### `GET /api/integration/v1/files/{token}`

Serves an audio or image file using a short-lived HMAC token. Public endpoint — no API key required (token carries its own auth).

**Path parameter**: `token` — HMAC-SHA256 token encoding `{uuid}:{file_type}:{expiry_unix}`, signed with `PILLARS_SECRET_KEY`.

**Response** `200`: Binary file stream with correct `Content-Type` (e.g., `audio/webm`, `audio/mp4`, `image/jpeg`).

**Errors**:
| Status | Condition |
|--------|-----------|
| 400 | Token malformed |
| 403 | Token expired or signature invalid |
| 404 | File not found on disk |

---

## ExpenseIntegrationRecord Schema

```json
{
  "uuid": "550e8400-e29b-41d4-a716-446655440000",
  "created_at": "2026-05-01T09:30:00Z",
  "updated_at": "2026-05-01T09:31:05Z",
  "synced_at": "2026-05-01T09:31:05Z",
  "employee": {
    "id": 7,
    "name": "Ahmed Hassan"
  },
  "amount": 250.00,
  "currency": "EGP",
  "vendor": "Spinneys",
  "category": "Food & Beverage",
  "notes": "Lunch for 10 staff",
  "own_money": false,
  "status": "completed",
  "raw_transcription": "دفعت مئتين وخمسين جنيه في سبينس...",
  "ai_extracted": {
    "amount": 250.00,
    "vendor": "سبينس",
    "category": "Food & Beverage",
    "notes": "غداء للموظفين"
  },
  "corrections_count": 2,
  "corrections": [
    {
      "field_name": "vendor",
      "ai_value": "سبينس",
      "human_value": "Spinneys",
      "corrected_at": "2026-05-01T09:30:45Z"
    }
  ],
  "ai_usage": {
    "transcription_model": "gpt-4o-mini-transcribe",
    "extraction_model": "gpt-4o-mini",
    "prompt_tokens": 412,
    "completion_tokens": 88
  },
  "audio_url": "https://omarahmedayoub.xyz/api/integration/v1/files/eyJ...",
  "image_url": "https://omarahmedayoub.xyz/api/integration/v1/files/eyJ..."
}
```

`audio_url` and `image_url` are `null` if no file was captured. URLs are valid for 15 minutes.

---

## New Admin Endpoints (Integration Key Management)

All require admin JWT.

---

### `POST /admin/integration/keys`

Create a new API key.

**Request body**:
```json
{
  "label": "Google Sheets Test",
  "expires_at": "2027-01-01T00:00:00Z"
}
```
`expires_at` is optional (null = no expiry).

**Response** `201`:
```json
{
  "id": "uuid",
  "label": "Google Sheets Test",
  "raw_key": "aB3xK7...",
  "key_prefix": "aB3xK7mQ",
  "created_at": "2026-05-05T10:00:00Z",
  "expires_at": "2027-01-01T00:00:00Z"
}
```

**Important**: `raw_key` is returned **only once** at creation. It is not stored; subsequent calls to list/get will not include it.

**Errors**:
| Status | Condition |
|--------|-----------|
| 401 | Not authenticated as admin |
| 422 | Missing `label` or invalid `expires_at` format |

---

### `GET /admin/integration/keys`

List all API keys (active and revoked).

**Response** `200`:
```json
[
  {
    "id": "uuid",
    "label": "Google Sheets Test",
    "key_prefix": "aB3xK7mQ",
    "created_at": "2026-05-05T10:00:00Z",
    "expires_at": "2027-01-01T00:00:00Z",
    "last_used_at": "2026-05-05T14:23:00Z",
    "revoked_at": null,
    "request_count": 47,
    "is_active": true
  }
]
```

---

### `DELETE /admin/integration/keys/{id}`

Revoke a key immediately. Sets `revoked_at = now()`.

**Response** `204`: No body.

**Errors**:
| Status | Condition |
|--------|-----------|
| 404 | Key not found |
| 409 | Key already revoked |

---

## Changed Endpoints

None. All existing endpoints (`/api/expenses`, `/api/corrections`, `/admin/*`, `/auth/*`) are unchanged.

---

## Frontend Routes Added (Admin)

| Path | Component | Description |
|------|-----------|-------------|
| `/admin/integrations` | `IntegrationsPage` | API key list, create, revoke; usage stats per key |

This is a new page in the existing lazy-loaded admin module. It does not affect any employee-facing routes.
