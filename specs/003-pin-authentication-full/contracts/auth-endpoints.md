# Contract: Authentication API Endpoints

**Feature**: 003-pin-authentication-full | **Date**: 2026-03-25

## POST /auth/login

Authenticates an employee by 4-digit PIN.

**Request**:
```json
{
  "pin": "1234"
}
```
- `pin`: exactly 4 digits, string type, regex `^\d{4}$`

**Success Response** (200):
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "employee_id": 1,
  "employee_name": "أحمد محمد",
  "expires_in": 28800
}
```

**Error Responses**:

| Status | Condition | Body |
|--------|-----------|------|
| 401 | Invalid PIN | `{"detail": "Invalid credentials"}` |
| 422 | Malformed request | Standard FastAPI validation error |
| 429 | Rate limited | `{"detail": "Too many login attempts", "retry_after": 720}` |

- `retry_after` is seconds remaining in the lockout window
- Error responses NEVER include the submitted PIN (FR-017)

**Rate Limiting**:
- 5 failed attempts per IP within rolling 15-minute window → 429
- Successful login clears the attempt counter for that IP
- `X-Forwarded-For` header used for IP behind reverse proxy; falls back to `request.client.host`

## GET /auth/verify

Validates a JWT token's current validity.

**Headers**: `Authorization: Bearer <token>`

**Success Response** (200):
```json
{
  "valid": true,
  "employee_id": 1,
  "employee_name": "أحمد محمد"
}
```

**Error Response** (401):
```json
{
  "valid": false,
  "employee_id": null,
  "employee_name": null
}
```

## Authentication Dependency

All protected endpoints use `get_current_employee` FastAPI dependency:

```python
async def get_current_employee(
    authorization: str = Header(...),
    session: AsyncSession = Depends(get_session),
) -> Employee
```

- Extracts Bearer token from Authorization header
- Decodes and validates JWT (signature + expiry)
- Loads employee from DB and confirms `is_active`
- Returns `Employee` model instance
- Raises `HTTPException(401)` on any failure

## Structured Logging Events

| Event | Level | Fields |
|-------|-------|--------|
| `auth_login_success` | INFO | employee_id, employee_name, ip_address |
| `auth_login_failed` | WARNING | ip_address, attempt_count |
| `auth_lockout_triggered` | WARNING | ip_address, window_start |
| `auth_token_verified` | DEBUG | employee_id |
| `auth_token_invalid` | DEBUG | reason |
