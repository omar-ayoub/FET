# Data Model: PIN Authentication Full-Stack

**Feature**: 003-pin-authentication-full | **Date**: 2026-03-25

## Existing Entity: Employee (Modified)

The `employees` table already has `pin_hash` (String 255, NOT NULL) from the initial migration. **No new migration needed for this column.**

| Field | Type | Nullable | Notes |
|-------|------|----------|-------|
| id | Integer PK | NO | Auto-increment |
| pin_hash | String(255) | NO | bcrypt hash (`$2b$` prefix) |
| name | String(100) | NO | Employee display name |
| is_active | Boolean | NO | Default true; inactive employees cannot log in |
| created_at | TIMESTAMP(tz) | NO | Auto-set |
| updated_at | TIMESTAMP(tz) | NO | Auto-set |

## New Entity: RateLimitAttempt

Tracks failed login attempts per IP for brute-force protection.

**Table name**: `rate_limit_attempts`

| Field | Type | Nullable | Default | Notes |
|-------|------|----------|---------|-------|
| id | Integer PK | NO | auto | Auto-increment |
| ip_address | String(45) | NO | — | IPv4 or IPv6 address |
| attempted_at | TIMESTAMP(tz) | NO | now() | When the failed attempt occurred |

**Indexes**:
- `ix_rate_limit_attempts_ip_attempted` on (ip_address, attempted_at) — composite index for efficient window queries

**Cleanup**: Rows older than 15 minutes are deleted on each login attempt (on-write pruning).

**SQLAlchemy Model**:
```python
class RateLimitAttempt(Base):
    __tablename__ = "rate_limit_attempts"
    __table_args__ = (
        Index("ix_rate_limit_attempts_ip_attempted", "ip_address", "attempted_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ip_address: Mapped[str] = mapped_column(String(45), nullable=False)
    attempted_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=False, server_default=text("now()")
    )
```

## New Entity: JWT Token (Stateless — not stored in DB)

Issued on successful login, verified on each protected request.

**JWT Payload (claims)**:
| Claim | Type | Description |
|-------|------|-------------|
| sub | str | Employee ID (as string) |
| name | str | Employee name |
| iat | int | Issued-at timestamp |
| exp | int | Expiry timestamp (iat + 8 hours) |

**Signing**: HS256 with `PILLARS_SECRET_KEY`

## Pydantic Schemas

### LoginRequest
```python
class LoginRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=4, pattern=r"^\d{4}$")
```

### LoginResponse
```python
class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    employee_id: int
    employee_name: str
    expires_in: int  # seconds until expiry
```

### TokenVerifyResponse
```python
class TokenVerifyResponse(BaseModel):
    valid: bool
    employee_id: int | None = None
    employee_name: str | None = None
```

### ErrorResponse (auth-specific)
```python
class AuthErrorResponse(BaseModel):
    detail: str
    retry_after: int | None = None  # seconds, only for rate limit
```

## State Transitions

### Rate Limit State Machine (per IP)
```
[Clean] --failed attempt--> [Attempt 1..4] --failed attempt--> [Locked Out]
[Attempt 1..4] --15 min passes--> [Clean]
[Locked Out] --15 min passes--> [Clean]
[Attempt 1..4] --successful login--> [Clean] (clear attempts for IP)
```

### Session State Machine (per user)
```
[Unauthenticated] --correct PIN--> [Authenticated (8h token)]
[Authenticated] --token expires--> [Unauthenticated]
[Authenticated] --401 response--> [Unauthenticated]
[Authenticated] --manual logout--> [Unauthenticated]
```
