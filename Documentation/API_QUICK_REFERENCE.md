# API Quick Reference

## Base URLs

- **Production**: `https://omarahmedayoub.xyz` (via Traefik; FastAPI serves both API and SPA)
- **Development**: `http://localhost:8000`

> ℹ️ API Swagger docs (`/docs`, `/redoc`) are not exposed in production. Use this reference guide instead.

---

## Authentication

### Employee Login
```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "employee@pillars.app", "password": "Employee2026!"}'

# Response:
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800,
  "employee_id": 1,
  "employee_name": "Ahmed"
}
```

### Forgot Password (anti-enumeration — always returns 200)
```bash
curl -X POST http://localhost:8000/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "employee@pillars.app"}'

# Response: 200 OK (regardless of whether email exists)
```

### Setup Password (initial setup via emailed token)
```bash
curl -X POST http://localhost:8000/auth/setup-password \
  -H "Content-Type: application/json" \
  -d '{"token": "<setup-token>", "password": "NewPassword123!"}'
```

### Reset Password (via reset token)
```bash
curl -X POST http://localhost:8000/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"token": "<reset-token>", "password": "NewPassword123!"}'
```

### Verify Token
```bash
curl -X GET http://localhost:8000/auth/verify \
  -H "Authorization: Bearer <token>"
```

### Save & Use Token
```bash
# Store in localStorage (frontend)
localStorage.setItem('pillars-auth-token', response.access_token);

# Use in all subsequent requests
curl -H "Authorization: Bearer <token>" http://localhost:8000/api/...
```

---

## Core API Workflows

### 1. Record & Sync Expense (Full Pipeline)

**Step 1: Create expense** ⚠️ Multipart form required
```bash
# Prepare metadata JSON
METADATA='{
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "amount": 150.50,
  "vendor": "Carrefour",
  "category": "Food & Beverage",
  "currency": "EGP",
  "description": "Weekly groceries",
  "project": null,
  "notes": "Shopping",
  "paid_with_personal_funds": false
}'

# Upload with voice + photo
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer <token>" \
  -F "audio_file=@recording.wav" \
  -F "image_file=@receipt.jpg" \
  -F "metadata=$METADATA"

# Upload with photo only (no voice recording)
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer <token>" \
  -F "image_file=@receipt.jpg" \
  -F "metadata=$METADATA"

# Response:
{
  "id": 42,
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "status": "pending",
  "created": true
}
```

**Note:** Only `metadata` is required. Both `audio_file` and `image_file` are optional — an expense can be submitted with audio only, image only, or both.

**Step 2: Update expense** (if user edits after creation)
```bash
# Prepare metadata JSON
METADATA='{
  "amount": 160.00,
  "vendor": "Carrefour Updated",
  "category": "Food & Beverage",
  "description": "Groceries",
  "notes": "Updated amount"
}'

curl -X PUT http://localhost:8000/api/expenses/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer <token>" \
  -F "audio_file=@new_recording.wav" \
  -F "metadata=$METADATA"

# Response:
{
  "id": 42,
  "device_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "created": false
}
```

**Note:** Only `metadata` is required. You can optionally provide `audio_file` and/or `image_file` to update them.

**Step 3: Sync corrections** (user corrections for AI improvement)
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

**Step 4: Fetch glossary** (for vendor autocomplete)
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
  -d '{"email": "admin@pillars.app", "password": "Admin2026!"}'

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
  -d '{"name": "Fatima", "email": "fatima@pillars.app"}'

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

> ℹ️ No authentication required — frontend calls this on app load.

```bash
curl -X GET http://localhost:8000/api/config/client

# Response (flattened structure):
{
  "allowed_categories": [
    "Food & Beverage",
    "Transport",
    "Supplies",
    "Venue",
    "Equipment",
    "Printing",
    "Staff",
    "Other"
  ],
  "camera_capture_enabled": true,
  "own_money_toggle_enabled": true,
  "status_labels_default": false,
  "default_language": "ar",
  "default_theme": "system",
  "max_recording_duration_seconds": 120,
  "sync_max_retries": 10,
  "auto_purge_days": 30
}
```

**Note:** Structure is flattened (not nested). Categories are admin-configurable via `/admin/config`.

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
const response = await apiClient.post('/auth/login', {
  email: 'employee@pillars.app',
  password: 'Employee2026!',
});
localStorage.setItem('pillars-auth-token', response.access_token);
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

## Protected Endpoints Reference

### Expense Operations
- `POST /api/expenses` — Upload new expense; `metadata` required, `audio_file` and `image_file` both optional (multipart form)
- `PUT /api/expenses/{device_uuid}` — Update expense metadata and files
- ❌ `GET /api/expenses` — **Not available** (use frontend IndexedDB instead)

### Auth Operations (public — no token required)
- `POST /auth/login` — Email + password → JWT
- `POST /auth/forgot-password` — Request reset email (always 200, anti-enumeration)
- `POST /auth/setup-password` — Set initial password via setup token
- `POST /auth/reset-password` — Reset password via reset token
- `GET /auth/verify` — Validate existing JWT

### Other Protected Endpoints
- `POST /api/audio/normalize` — Normalize audio to 16kHz WAV
- `POST /api/ai/transcribe` — Transcribe audio to text
- `POST /api/ai/extract` — Extract expense data from text
- `POST /api/ai/process` — Full pipeline (normalize + transcribe + extract)
- `POST /api/corrections/batch` — Sync user corrections
- `POST /api/glossary/sync` — Fetch vendor glossary

---

## Database Schema Reference

### Expense Statuses
- `draft` — Initial state, not synced
- `pending` — Waiting to sync
- `processing` — Being processed by backend
- `completed` — Successfully synced
- `failed` — Sync failed, retrying
- `permanently_failed` — Exceeded retry limit

### Categories (Admin-Configurable)
Default:
- Food & Beverage
- Transport
- Supplies
- Venue
- Equipment
- Printing
- Staff
- Other

These can be overridden via `/admin/config` endpoint.

---

## Testing with cURL

### Test Workflow

```bash
# 1. Login as employee
TOKEN=$(curl -s -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "employee@pillars.app", "password": "Employee2026!"}' | jq -r '.access_token')

# 2a. Create expense with audio (multipart form)
METADATA='{"device_uuid":"550e8400-e29b-41d4-a716-446655440000","amount":100.00,"vendor":"Shop","category":"Supplies","currency":"EGP"}'
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer $TOKEN" \
  -F "audio_file=@recording.wav" \
  -F "metadata=$METADATA"

# 2b. Create expense with image only (no audio)
curl -X POST http://localhost:8000/api/expenses \
  -H "Authorization: Bearer $TOKEN" \
  -F "image_file=@receipt.jpg" \
  -F "metadata=$METADATA"

# 3. Check health
curl http://localhost:8000/health | jq .

# 4. Get config (no auth required)
curl http://localhost:8000/api/config/client | jq .

# 5. Admin login
ADMIN_TOKEN=$(curl -s -X POST http://localhost:8000/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@pillars.app", "password": "Admin2026!"}' | jq -r '.access_token')

# 6. List employees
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
          "raw": "{\"email\": \"employee@pillars.app\", \"password\": \"Employee2026!\"}"
        }
      }
    }
  ]
}
```

---

**End of API Quick Reference**
