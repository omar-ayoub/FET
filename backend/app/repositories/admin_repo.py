"""Admin repository — data access for admin-specific operations."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.admin_audit_log import AdminAuditLog
from app.models.ai_usage import AIUsageLog
from app.models.correction import Correction
from app.models.employee import Employee
from app.models.entity_glossary import EntityGlossary
from app.models.expense import Expense
from app.models.rate_limit import RateLimitAttempt


class AdminRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    # ── Employee queries ──────────────────────────────────────────────────

    async def list_employees(self) -> list[dict]:
        """List all employees with expense count and AI cost totals."""
        # Subquery for expense counts
        expense_count_sq = (
            select(
                Expense.employee_id,
                func.count(Expense.id).label("expense_count"),
            )
            .group_by(Expense.employee_id)
            .subquery()
        )

        # Subquery for AI cost totals
        ai_cost_sq = (
            select(
                AIUsageLog.employee_id,
                func.coalesce(func.sum(AIUsageLog.estimated_cost_usd), 0.0).label("ai_cost_total"),
            )
            .group_by(AIUsageLog.employee_id)
            .subquery()
        )

        stmt = (
            select(
                Employee,
                func.coalesce(expense_count_sq.c.expense_count, 0).label("expense_count"),
                func.coalesce(ai_cost_sq.c.ai_cost_total, 0.0).label("ai_cost_total"),
            )
            .outerjoin(expense_count_sq, Employee.id == expense_count_sq.c.employee_id)
            .outerjoin(ai_cost_sq, Employee.id == ai_cost_sq.c.employee_id)
            .order_by(Employee.id)
        )

        result = await self.session.execute(stmt)
        rows = result.all()
        return [
            {
                "employee": row[0],
                "expense_count": row[1],
                "ai_cost_total": float(row[2]),
            }
            for row in rows
        ]

    async def get_employee(self, employee_id: int) -> Employee | None:
        stmt = select(Employee).where(Employee.id == employee_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_employee_stats(self, employee_id: int) -> dict:
        """Get expense count and AI cost for a single employee."""
        expense_count_stmt = select(func.count(Expense.id)).where(
            Expense.employee_id == employee_id
        )
        ai_cost_stmt = select(
            func.coalesce(func.sum(AIUsageLog.estimated_cost_usd), 0.0)
        ).where(AIUsageLog.employee_id == employee_id)

        expense_result = await self.session.execute(expense_count_stmt)
        ai_result = await self.session.execute(ai_cost_stmt)

        return {
            "expense_count": expense_result.scalar() or 0,
            "ai_cost_total": float(ai_result.scalar() or 0.0),
        }

    # ── Rate limit queries ────────────────────────────────────────────────

    async def get_active_lockouts(self, window_minutes: int = 15, threshold: int = 5) -> list[dict]:
        """Get IPs currently locked out."""
        window_start = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
        stmt = (
            select(
                RateLimitAttempt.ip_address,
                func.count(RateLimitAttempt.id).label("attempt_count"),
                func.max(RateLimitAttempt.attempted_at).label("latest_attempt"),
            )
            .where(RateLimitAttempt.attempted_at >= window_start)
            .group_by(RateLimitAttempt.ip_address)
            .having(func.count(RateLimitAttempt.id) >= threshold)
        )
        result = await self.session.execute(stmt)
        return [
            {
                "ip_address": row.ip_address,
                "attempt_count": row.attempt_count,
                "latest_attempt": row.latest_attempt,
            }
            for row in result.all()
        ]

    async def clear_rate_limit(self, ip_address: str) -> int:
        """Delete all rate limit attempts for an IP. Returns deleted count."""
        stmt = delete(RateLimitAttempt).where(
            RateLimitAttempt.ip_address == ip_address
        )
        result = await self.session.execute(stmt)
        return result.rowcount

    # ── Audit log queries ─────────────────────────────────────────────────

    async def list_audit_logs(
        self,
        *,
        admin_id: int | None = None,
        action: str | None = None,
        page: int = 1,
        size: int = 50,
    ) -> tuple[list[dict], int]:
        """List audit log entries with optional filters."""
        base = select(AdminAuditLog, Employee.name.label("admin_name")).outerjoin(
            Employee, AdminAuditLog.admin_id == Employee.id
        )
        count_base = select(func.count(AdminAuditLog.id))

        if admin_id is not None:
            base = base.where(AdminAuditLog.admin_id == admin_id)
            count_base = count_base.where(AdminAuditLog.admin_id == admin_id)
        if action:
            base = base.where(AdminAuditLog.action == action)
            count_base = count_base.where(AdminAuditLog.action == action)

        total_result = await self.session.execute(count_base)
        total = total_result.scalar() or 0

        stmt = base.order_by(AdminAuditLog.created_at.desc()).offset(
            (page - 1) * size
        ).limit(size)

        result = await self.session.execute(stmt)
        rows = result.all()
        entries = [
            {
                "id": row[0].id,
                "admin_id": row[0].admin_id,
                "admin_name": row[1],
                "action": row[0].action,
                "target_type": row[0].target_type,
                "target_id": row[0].target_id,
                "old_value": row[0].old_value,
                "new_value": row[0].new_value,
                "ip_address": row[0].ip_address,
                "created_at": row[0].created_at,
            }
            for row in rows
        ]
        return entries, total

    # ── System stats ──────────────────────────────────────────────────────

    async def get_system_stats(self) -> dict:
        """Get aggregate system statistics."""
        employees_stmt = select(
            func.count(Employee.id),
            func.count(Employee.id).filter(Employee.is_active.is_(True)),
        )
        expenses_stmt = select(func.count(Expense.id))
        glossary_stmt = select(func.count(EntityGlossary.id))
        corrections_stmt = select(func.count(Correction.id))
        ai_stmt = select(
            func.count(AIUsageLog.id),
            func.coalesce(func.sum(AIUsageLog.estimated_cost_usd), 0.0),
        )

        emp_result = await self.session.execute(employees_stmt)
        exp_result = await self.session.execute(expenses_stmt)
        glos_result = await self.session.execute(glossary_stmt)
        corr_result = await self.session.execute(corrections_stmt)
        ai_result = await self.session.execute(ai_stmt)

        emp_row = emp_result.one()
        ai_row = ai_result.one()

        return {
            "total_employees": emp_row[0],
            "active_employees": emp_row[1],
            "total_expenses": exp_result.scalar() or 0,
            "total_glossary_entries": glos_result.scalar() or 0,
            "total_corrections": corr_result.scalar() or 0,
            "total_ai_calls": ai_row[0],
            "total_ai_cost_usd": float(ai_row[1]),
        }
