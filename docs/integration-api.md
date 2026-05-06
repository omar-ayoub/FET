# Integration API — Consumer Guide

## Authentication

All integration endpoints require an API key in the `Authorization` header:

```
Authorization: Bearer <your-api-key>
```

API keys are issued by an admin via the admin panel (`/admin/integrations`).

## Base URL

```
https://omarahmedayoub.xyz/api/integration/v1
```

## Expense Status & Visibility

Only expenses with status `completed` are returned by the integration API. Expenses submitted by employees arrive with status `pending` — an admin must approve them before they appear here.

**Approve an expense (admin API):**
```
PATCH /admin/expenses/{expense_id}/status
Authorization: Bearer <admin-jwt>
Content-Type: application/json

{"status": "completed"}
```

This is typically done via the admin dashboard (`/admin/expenses`).

## List Expenses

```
GET /expenses?since=2026-01-01T00:00:00Z&page_size=50
```

**Parameters**:
- `since` (optional) — ISO 8601 timestamp, returns expenses updated after this time
- `page_size` (optional) — 1–200, default 50
- `cursor` (optional) — opaque pagination token from previous response

**Response**:
```json
{
  "items": [...],
  "next_cursor": "eyJ...",
  "total": 142
}
```

When `next_cursor` is `null`, all records have been fetched.

**Pagination loop example**:
```python
cursor = None
while True:
    url = f"{BASE}/expenses?page_size=200"
    if cursor:
        url += f"&cursor={cursor}"
    response = requests.get(url, headers={"Authorization": f"Bearer {API_KEY}"})
    data = response.json()
    items.extend(data["items"])
    cursor = data.get("next_cursor")
    if not cursor:
        break
```

## Get Single Expense

```
GET /expenses/{uuid}
```

Returns a complete expense record including signed URLs for audio/image files.

## Signed URLs

The `audio_url` and `image_url` fields contain time-limited signed URLs (valid for 15 minutes). To access the file, simply GET the URL — no API key needed:

```
GET /files/{token}
```

If the URL has expired, re-fetch the expense record to get a fresh signed URL.

## Rate Limiting

- 60 requests per minute per API key
- Exceeding the limit returns `429 Too Many Requests` with a `Retry-After` header

## Error Codes

| Status | Meaning |
|--------|---------|
| 401 | Invalid, missing, or revoked API key |
| 404 | Expense not found (or not completed) |
| 422 | Invalid query parameter |
| 429 | Rate limit exceeded |
