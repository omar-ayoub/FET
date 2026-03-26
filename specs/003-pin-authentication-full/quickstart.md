# Quickstart: PIN Authentication Full-Stack

**Feature**: 003-pin-authentication-full | **Date**: 2026-03-25

## Prerequisites

- Module 1 (Frontend PWA Shell) completed
- Module 2 (Backend Foundation) completed
- Docker Desktop running
- Node.js 20+ and pnpm installed

## Backend Setup

### 1. Install new dependencies

Add to `backend/requirements.txt`:
```
python-jose[cryptography]>=3.3.0
passlib[bcrypt]>=1.7.4
```

### 2. Apply database migration

```bash
docker compose up -d
docker compose exec api alembic upgrade head
```

This creates the `rate_limit_attempts` table.

### 3. Seed a test employee

```bash
docker compose exec api python -c "
import asyncio
from passlib.context import CryptContext
from app.database import get_session_maker

pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')

async def seed():
    async with get_session_maker()() as session:
        from sqlalchemy import text
        pin_hash = pwd_context.hash('1234')
        await session.execute(
            text(\"INSERT INTO employees (pin_hash, name) VALUES (:hash, :name) ON CONFLICT DO NOTHING\"),
            {'hash': pin_hash, 'name': 'Test Employee'}
        )
        await session.commit()
        print('Seeded employee with PIN 1234')

asyncio.run(seed())
"
```

### 4. Test login endpoint

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234"}'
```

Expected: `{"access_token": "eyJ...", "token_type": "bearer", "employee_id": 1, "employee_name": "Test Employee", "expires_in": 28800}`

### 5. Test token verification

```bash
TOKEN=$(curl -s -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234"}' | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

curl http://localhost:8000/auth/verify \
  -H "Authorization: Bearer $TOKEN"
```

Expected: `{"valid": true, "employee_id": 1, "employee_name": "Test Employee"}`

## Frontend Setup

### 1. Start the dev server

```bash
pnpm dev
```

### 2. Test login flow

1. Navigate to `http://localhost:5173`
2. You should be redirected to `/login`
3. Enter PIN `1234` on the numeric pad
4. Tap Submit
5. You should be redirected to the home screen

### 3. Test rate limiting

Enter wrong PINs 5 times. On the 6th attempt, you should see a lockout message with remaining wait time.

## Running Tests

### Backend

```bash
docker compose exec api pytest tests/unit/test_auth_service.py -v
docker compose exec api pytest tests/integration/test_auth_endpoints.py -v
```

### Frontend

```bash
pnpm test -- --run src/**/*auth*
```

## Key Configuration

| Variable | Value | Where |
|----------|-------|-------|
| `PILLARS_SECRET_KEY` | Set in `.env` | JWT signing key |
| JWT expiry | 8 hours | Hardcoded per constitution |
| Rate limit | 5 attempts / 15 min | Per IP, stored in PostgreSQL |
| PIN length | 4 digits | Validated on both client and server |
