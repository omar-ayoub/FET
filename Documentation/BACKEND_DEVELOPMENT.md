# Backend Development Guide

## Quick Reference

### Project Tech Stack
- **FastAPI 0.130+** — Async HTTP API
- **SQLAlchemy 2.0+** — ORM with type hints
- **PostgreSQL 16** — Production database
- **Alembic** — Schema migrations
- **Pydantic V2** — Request/response validation
- **OpenAI SDK** — GPT API calls
- **ffmpeg** — Audio processing
- **slowapi** — Rate limiting
- **structlog** — JSON logging

---

## Architecture Overview

### Layered Design

```
HTTP Routers (app/routers/)
    ↓ (FastAPI endpoint handlers)
    ├─ parse request body (Pydantic schema)
    ├─ validate JWT (if protected)
    └─ call Service layer

Services (app/services/)
    ↓ (business logic)
    ├─ call Repositories for data
    ├─ call external APIs (OpenAI, ffmpeg)
    └─ transform data

Repositories (app/repositories/)
    ↓ (data access)
    └─ query/mutate ORM models

Models (app/models/)
    ↓ (SQLAlchemy ORM)
    └─ PostgreSQL database

```

**Import Rule**:
```
Routers MAY import: Services, Schemas
Services MAY import: Repositories, Models
Repositories MAY import: Models, Session
NO reverse imports (e.g., Repo must never import Router)
```

---

## Models (SQLAlchemy ORM)

### Key Rules for Models

1. **Use Mapped[] type hints** (SQLAlchemy 2.0+)
   ```python
   amount: Mapped[Decimal]  # ✅ Good
   amount = Column(Numeric)  # ❌ Bad (legacy)
   ```

2. **Use mapped_column()** (not Column())
   ```python
   amount: Mapped[Decimal] = mapped_column(Numeric(10, 2))
   ```

3. **All timestamps have server defaults**
   ```python
   created_at: Mapped[datetime] = mapped_column(server_default=func.now())
   ```

4. **Foreign keys use ondelete strategy**
   ```python
   employee_id: Mapped[int] = mapped_column(
       ForeignKey("employees.id", ondelete="RESTRICT")
   )
   ```

5. **Use relationships with back_populates**
   ```python
   # In Employee model:
   expenses: Mapped[list["Expense"]] = relationship(back_populates="employee")

   # In Expense model:
   employee: Mapped["Employee"] = relationship(back_populates="expenses")
   ```

---

## Schemas (Pydantic V2)

All request/response data validated with Pydantic.

```python
# ✅ Good — V2 style
from pydantic import BaseModel, Field, ConfigDict

class ExpenseResponse(BaseModel):
    id: int
    amount: Decimal
    vendor: str | None

    model_config = ConfigDict(from_attributes=True)

# ❌ Bad — V1 style
class ExpenseResponse(BaseModel):
    class Config:
        orm_mode = True  # Old syntax
```

---

## Services (Business Logic)

Services contain business logic, no FastAPI dependencies.

```python
class AIService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def transcribe_audio(self, audio_data: bytes, employee_id: int) -> str:
        """Transcribe audio using OpenAI."""
        # Call API, track tokens, return result
        pass
```

---

## Routers (HTTP Endpoints)

Routers are thin layers that parse requests, call services, return responses.

```python
@router.post("/api/expenses")
async def create_expense(
    request: ExpenseCreateRequest,
    employee: Employee = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> ExpenseResponse:
    """Create new expense."""
    service = ExpenseService(session)
    expense = await service.create(request, employee.id)
    return ExpenseResponse.model_validate(expense)
```

---

## Database & Migrations

### Create Migrations

```bash
# Auto-generate migration from model changes
docker compose exec api alembic revision --autogenerate -m "Add new field"

# View migration file, then apply
docker compose exec api alembic upgrade head

# Rollback if needed
docker compose exec api alembic downgrade -1
```

---

## Testing

### Unit Tests (Services)

Test business logic in isolation (no DB):

```python
@pytest.mark.asyncio
async def test_transcribe_audio(session):
    service = AIService(session)
    # Mock OpenAI, test logic
    pass
```

### Integration Tests (Routes + DB)

Test full flow with database:

```python
async def test_create_expense(client, token):
    response = client.post(
        "/api/expenses",
        json={"device_uuid": "...", "amount": 150.50},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201
```

---

## Common Patterns

### Async/Await (All I/O is async)

```python
# ✅ Good
async def create_expense(self, data, session):
    expense = Expense(**data)
    session.add(expense)
    await session.commit()
    return expense

# ❌ Bad (blocking)
def create_expense(self, data, session):
    expense = Expense(**data)
    session.add(expense)
    session.commit()  # Blocks entire server!
    return expense
```

### Batch Operations

```python
# ✅ Good — one commit for 1000 records
expenses = [Expense(...) for _ in range(1000)]
session.add_all(expenses)
await session.commit()

# ❌ Bad — 1000 commits (very slow)
for expense in expenses:
    session.add(expense)
    await session.commit()
```

### Error Handling

```python
if not employee:
    raise HTTPException(status_code=404, detail="Employee not found")
```

---

## Performance Tips

### 1. Add Database Indexes

```python
class Expense(Base):
    __table_args__ = (
        Index("ix_expenses_employee_id", "employee_id"),
        Index("ix_expenses_status", "status"),
    )
```

### 2. Connection Pooling (Production)

```bash
PILLARS_DB_POOL_SIZE=20
PILLARS_DB_MAX_OVERFLOW=40
```

### 3. Query Optimization

```python
# ✅ Select only needed columns
stmt = select(Employee.id, Employee.name)

# ❌ Select entire row
stmt = select(Employee)
```

---

## Debugging

### Enable SQL Logging

```bash
docker compose logs -f api | grep ERROR
docker compose logs -f api | grep "SQL:"
```

### Test Query Directly

```bash
docker compose exec db psql -U pillars -d pillars_dev
postgres=# SELECT * FROM expenses LIMIT 5;
```

---

## Deployment Checklist

- [ ] All tests pass (`pytest`)
- [ ] Type check passes (`mypy app/`)
- [ ] Linting passes (`black app/`, `flake8 app/`)
- [ ] All migrations applied (`alembic upgrade head`)
- [ ] Environment variables set
- [ ] Secret key is 32+ characters
- [ ] CORS origins configured
- [ ] Logging configured for production
- [ ] Database backups in place

---

**End of Backend Development Guide**
