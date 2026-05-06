"""Read-only repository for the integration API.

All queries filter on Expense.status == 'completed' at the database level.
No INSERT/UPDATE/DELETE operations are performed.
"""

from datetime import datetime

from sqlalchemy import func, select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.expense import Expense, ExpenseStatus
from app.models.correction import Correction
from app.models.ai_usage import AIUsageLog
from app.models.employee import Employee
from app.utils.cursor import encode_cursor, decode_cursor


async def get_completed_expenses_count(
    db: AsyncSession, since: datetime | None = None
) -> int:
    stmt = select(func.count(Expense.id)).where(
        Expense.status == ExpenseStatus.completed
    )
    if since:
        stmt = stmt.where(Expense.updated_at >= since)
    result = await db.execute(stmt)
    return result.scalar_one()


async def list_completed_expenses(
    db: AsyncSession,
    since: datetime | None,
    cursor: dict | None,
    page_size: int,
) -> tuple[list[Expense], int]:
    stmt = (
        select(Expense)
        .where(Expense.status == ExpenseStatus.completed)
        .options(
            selectinload(Expense.employee),
            selectinload(Expense.corrections),
        )
        .order_by(Expense.updated_at.asc(), Expense.device_uuid.asc())
    )

    if since:
        stmt = stmt.where(Expense.updated_at >= since)

    if cursor:
        stmt = stmt.where(
            (Expense.updated_at > cursor["updated_at"])
            | (
                (Expense.updated_at == cursor["updated_at"])
                & (Expense.device_uuid == cursor["id"])
            )
        )

    total = await get_completed_expenses_count(db, since)

    stmt = stmt.limit(page_size + 1)
    result = await db.execute(stmt)
    rows = list(result.scalars().all())

    return rows, total


async def get_completed_expense_by_uuid(
    db: AsyncSession, device_uuid: str
) -> Expense | None:
    stmt = (
        select(Expense)
        .where(
            and_(
                Expense.device_uuid == device_uuid,
                Expense.status == ExpenseStatus.completed,
            )
        )
        .options(
            selectinload(Expense.employee),
            selectinload(Expense.corrections),
        )
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def get_ai_usage_for_expense(
    db: AsyncSession, employee_id: int
) -> list[AIUsageLog]:
    stmt = (
        select(AIUsageLog)
        .where(AIUsageLog.employee_id == employee_id)
        .order_by(AIUsageLog.created_at.desc())
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())
