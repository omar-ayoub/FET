# API Quick Reference

## Base URLs

- **Development**: `http://localhost:8000`
- **API Docs (Swagger)**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

---

## Authentication

### Employee Login
```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234"}'

# Response:
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800,
  "user": {
    "id": 1,
    "name": "Ahmed",
    "is_admin": false
  }
}
```

### Save Token
```bash
# Store in localStorage (frontend)
localStorage.setItem('pillars-token', response.access_token);

# Use in all subsequent requests
curl -H "Authorization: Bearer <token>" http://localhost:8000/api/...
```

### Verify Token
```bash
curl -X GET http://localhost:8000/auth/verify \
  -H "Authorization: Bearer <token>"
```

---

## Core API Workflows

### 1. Record & Sync Expense (Full Pipeline)

**Step 1: Normalize audio** (if needed)
```bash
curl -X POST http://localhost:8000/api/audio/normalize \
  -H "Authorization: Bearer <token>" \
  -F "file=@recording.wav"

# Response:
{
  "audio_base64": "SUQzBAAAAAAAI1NT...",
  "format": "audio/wav",
  "duration_seconds": 45
}
```

**Step 2: Full AI pipeline** (transcribe + extract)
```bash
curl -X POST http://localhost:8000/api/ai/process \
  -H "Authorization: Bearer <token>" \
  -F "audio_file=@normalized_audio.wav" \
  -F "transcription_hint=common Arabic words"

# Response:
{
  "expense": {
    "vendor": "Carrefour",
    "amount": 150.50,
    "currency": "EGP",
    "category": "Groceries",
    "notes": null,
    "raw_transcription": "قلت أنني ذهبت..."
  },
  "usage": {
    "transcription_tokens": 250,
    "extraction_tokens": 300,
    "total_cost_usd": 0.0015
  }
}
```

**Step 3: Create expense in DB**
```bash
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
    "amount": 150.50,
    "vendor": "Carrefour",
    "category": "Groceries",
    "currency": "EGP",
    "audio_path": "s3://bucket/audio_123.wav",
    "notes": "Weekly groceries"
  }'

# Response:
{
  "id": 42,
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "amount": 150.50,
  "vendor": "Carrefour",
  "category": "Groceries",
  "status": "completed",
  "created_at": "2026-04-14T17:30:09Z",
  "updated_at": "2026-04-14T17:30:09Z"
}
```

**Step 4: Update expense** (if user edits)
```bash
curl -X PUT http://localhost:8000/api/expenses/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "vendor": "Carrefour - Updated",
    "category": "Groceries"
  }'
```

**Step 5: Sync corrections** (user corrections for AI improvement)
```bash
curl -X POST http://localhost:8000/api/corrections/batch \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "corrections": [
      {
        "expense_device_uuid": "550e8400-e29b-41d4-a716-446655440000",
        "field_name": "vendor",
        "original_value": "Carrefure",
        "corrected_value": "Carrefour"
      }
    ]
  }'

# Response:
{
  "synced_count": 1,
  "failed_count": 0,
  "errors": []
}
```

**Step 6: Fetch glossary** (for vendor autocomplete)
```bash
curl -X POST http://localhost:8000/api/glossary/sync \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"last_sync": "2026-04-14T17:00:00Z"}'

# Response:
{
  "entries": [
    {
      "field_name": "vendor",
      "canonical_value": "Carrefour",
      "aliases": ["Carrefure", "Carefour"],
      "usage_count": 1200
    }
  ],
  "synced_at": "2026-04-14T17:30:09Z"
}
```

---

### 2. Admin Operations

**Login as admin**
```bash
curl -X POST http://localhost:8000/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234", "password": "admin_secret"}'

# Response:
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 14400
}
```

**Create employee**
```bash
curl -X POST http://localhost:8000/admin/employees \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{"pin": "5678", "name": "Fatima"}'

# Response:
{
  "id": 25,
  "name": "Fatima",
  "is_active": true,
  "is_admin": false,
  "created_at": "2026-04-14T17:30:09Z"
}
```

**Update config**
```bash
curl -X PUT http://localhost:8000/admin/config \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "updates": {
      "feature.camera_capture_enabled": "false",
      "frontend.max_recording_duration_seconds": "180"
    }
  }'

# Response:
{
  "updated_count": 2
}
```

**Get usage analytics**
```bash
curl -X GET "http://localhost:8000/admin/usage/daily?date=2026-04-14" \
  -H "Authorization: Bearer <admin_token>"

# Response:
{
  "date": "2026-04-14",
  "total_tokens": 15000,
  "total_cost_usd": 0.045,
  "by_model": {
    "gpt-4o-mini-transcribe": {"tokens": 8000, "cost": 0.0024},
    "gpt-4o-mini": {"tokens": 7000, "cost": 0.0026}
  }
}
```

**Browse expenses** (admin view)
```bash
curl -X GET "http://localhost:8000/admin/expenses?status=completed&limit=50&offset=0" \
  -H "Authorization: Bearer <admin_token>"

# Response:
{
  "expenses": [
    {
      "id": 42,
      "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
      "employee_id": 1,
      "employee_name": "Ahmed",
      "amount": 150.50,
      "vendor": "Carrefour",
      "status": "completed",
      "created_at": "2026-04-14T17:30:09Z"
    }
  ],
  "total": 1200
}
```

---

## Common Error Responses

### 400 Bad Request
```json
{
  "detail": [
    {
      "loc": ["body", "amount"],
      "msg": "ensure this value is greater than 0",
      "type": "value_error.number.not_gt"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "detail": "Invalid token"
}
```

### 404 Not Found
```json
{
  "detail": "Employee not found"
}
```

### 409 Conflict (Idempotency)
```json
{
  "detail": "Expense already exists (device_uuid conflict)"
}
```

### 429 Too Many Requests
```json
{
  "error_code": "RATE_LIMIT_EXCEEDED",
  "detail": "Too many requests. Please try again later."
}
```

### 503 Service Unavailable
```json
{
  "detail": "OpenAI API unavailable"
}
```

---

## Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| `/auth/login` | 5 | 15 minutes (IP-based) |
| `/api/audio/normalize` | 5 | per minute (per user) |
| `/api/ai/transcribe` | 2 | per minute (per user) |
| `/api/ai/extract` | 2 | per minute (per user) |
| `/api/ai/process` | 2 | per minute (per user) |
| Other `/api/*` | Unlimited | — |

---

## Frontend Config Endpoint

**Get runtime config** (used by frontend to show/hide features)

```bash
curl -X GET http://localhost:8000/api/config/client \
  -H "Authorization: Bearer <token>"

# Response:
{
  "ai": {
    "allowed_categories": [
      "Accommodation",
      "Transport",
      "Meals",
      "Utilities",
      "Other"
    ],
    "transcription_hint": "Arabic transcription hint..."
  },
  "feature": {
    "camera_capture_enabled": true,
    "own_money_toggle_enabled": true,
    "status_labels_default": false
  },
  "frontend": {
    "max_recording_duration_seconds": 120,
    "sync_max_retries": 10,
    "auto_purge_days": 30
  }
}
```

---

## Health & System Endpoints

### System Health
```bash
curl http://localhost:8000/health

# Response:
{
  "status": "healthy",
  "database": "connected",
  "ffmpeg": {
    "status": "available",
    "version": "ffmpeg version 7.1.3..."
  },
  "version": "0.1.0",
  "timestamp": "2026-04-14T17:30:09.398904+00:00"
}
```

### Admin System Health
```bash
curl -X GET http://localhost:8000/admin/system/health \
  -H "Authorization: Bearer <admin_token>"

# Response:
{
  "status": "healthy",
  "database": {
    "connected": true,
    "active_connections": 3,
    "pool_size": 5
  },
  "ffmpeg": {
    "status": "available",
    "version": "ffmpeg version 7.1.3"
  },
  "openai": {
    "last_call": "2026-04-14T17:30:09Z",
    "error_rate_1h": 0.001
  }
}
```

---

## Common Frontend Usage (JavaScript/TypeScript)

### Setup API Client

```typescript
// src/services/apiClient.ts
export const apiClient = {
  async post(path: string, body: any) {
    const token = localStorage.getItem('pillars-token');
    const response = await fetch(`/api${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  },
};
```

### Login

```typescript
const response = await apiClient.post('/auth/login', { pin: '1234' });
localStorage.setItem('pillars-token', response.access_token);
```

### Sync Expenses

```typescript
const unsyncedExpenses = await db.expenses
  .where('status')
  .equals('pending')
  .toArray();

for (const expense of unsyncedExpenses) {
  try {
    const response = await apiClient.post('/expenses', expense);
    await db.expenses.update(expense.device_uuid, {
      status: 'synced',
      synced_at: new Date(),
    });
  } catch (error) {
    console.error('Sync failed:', error);
  }
}
```

### Fetch Config

```typescript
const config = await apiClient.get('/config/client');
setCategories(config.ai.allowed_categories);
setMaxDuration(config.frontend.max_recording_duration_seconds);
```

---

## Database Schema Reference

### Expense Statuses
- `pending` — Unsync'd (local only)
- `processing` — Being processed by backend
- `completed` — Successfully synced
- `failed` — Sync failed, retrying

### Categories (Configurable)
Default:
- Accommodation
- Transport
- Meals
- Utilities
- Office Supplies
- Communications
- Other
- (Custom via admin config)

---

## Testing with cURL

### Test Workflow

```bash
# 1. Login
TOKEN=$(curl -s -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234"}' | jq -r '.access_token')

# 2. Record expense
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
    "amount": 100,
    "vendor": "Shop",
    "category": "Other",
    "currency": "EGP"
  }'

# 3. Check health
curl http://localhost:8000/health | jq .

# 4. Admin login
ADMIN_TOKEN=$(curl -s -X POST http://localhost:8000/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234", "password": "admin_password"}' | jq -r '.access_token')

# 5. List employees
curl -X GET http://localhost:8000/admin/employees \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

---

## Postman Collection

Request format for Postman:

```json
{
  "info": {
    "name": "Pillars Voice Ops API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Login",
      "request": {
        "method": "POST",
        "url": "{{base_url}}/auth/login",
        "body": {
          "mode": "raw",
          "raw": "{\"pin\": \"1234\"}"
        }
      }
    }
  ]
}
```

---

**End of API Quick Reference**
