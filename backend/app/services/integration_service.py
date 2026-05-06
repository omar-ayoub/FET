"""Integration service — orchestrates repo calls, schema mapping, signed URL generation.

Follows P6 layered architecture: router → service → repository.
"""

from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.models.expense import Expense
from app.models.integration_api_key import IntegrationApiKey
from app.repositories.integration_repository import (
    list_completed_expenses,
    get_completed_expense_by_uuid,
    get_ai_usage_for_expense,
)
from app.utils.cursor import encode_cursor, decode_cursor
from app.services.config_service import get_config
from app.utils.signed_urls import generate_file_token
from app.schemas.integration import (
    ExpenseIntegrationRecord,
    IntegrationExpenseList,
    CorrectionRecord,
    AiUsageRecord,
    EmployeeRef,
)

logger = structlog.get_logger(__name__)


def _build_file_url(base_url: str, expense_uuid, file_type: str, ttl: int) -> str:
    token = generate_file_token(expense_uuid, file_type, ttl)
    return f"{base_url}/api/integration/v1/files/{token}"


def build_expense_record(
    expense: Expense,
    base_url: str,
    ttl: int,
    ai_usage_logs: list | None = None,
) -> ExpenseIntegrationRecord:
    corrections = [
        CorrectionRecord(
            field_name=c.field_name,
            ai_value=c.ai_value,
            human_value=c.human_value,
            corrected_at=c.created_at,
        )
        for c in (expense.corrections or [])
    ]

    ai_usage_data = None
    if ai_usage_logs:
        trans_log = next(
            (l for l in ai_usage_logs if l.operation == "transcription"), None
        )
        extract_log = next(
            (
                l
                for l in ai_usage_logs
                if l.operation in ("extraction", "extraction_retry")
            ),
            None,
        )
        if trans_log or extract_log:
            ai_usage_data = AiUsageRecord(
                transcription_model=trans_log.model if trans_log else None,
                extraction_model=extract_log.model if extract_log else None,
                prompt_tokens=(extract_log.input_tokens if extract_log else None),
                completion_tokens=(extract_log.output_tokens if extract_log else None),
            )

    audio_url = None
    if expense.audio_path:
        audio_url = _build_file_url(base_url, expense.device_uuid, "audio", ttl)

    image_url = None
    if expense.image_path:
        image_url = _build_file_url(base_url, expense.device_uuid, "image", ttl)

    ai_extracted = {}
    if expense.raw_transcription:
        ai_extracted = {
            "amount": float(expense.amount) if expense.amount else None,
            "vendor": expense.vendor,
            "category": expense.category,
            "notes": expense.notes,
        }

    return ExpenseIntegrationRecord(
        uuid=str(expense.device_uuid),
        created_at=expense.created_at,
        updated_at=expense.updated_at,
        synced_at=expense.updated_at,
        employee=EmployeeRef(
            id=expense.employee.id,
            name=expense.employee.name,
        ),
        amount=float(expense.amount) if expense.amount else None,
        currency=expense.currency,
        vendor=expense.vendor,
        category=expense.category,
        notes=expense.notes,
        own_money=None,
        status=expense.status.value
        if hasattr(expense.status, "value")
        else str(expense.status),
        raw_transcription=expense.raw_transcription,
        ai_extracted=ai_extracted if ai_extracted else None,
        corrections_count=len(corrections),
        corrections=corrections,
        ai_usage=ai_usage_data,
        audio_url=audio_url,
        image_url=image_url,
        latitude=expense.latitude,
        longitude=expense.longitude,
        location_accuracy=expense.location_accuracy,
        location_captured_at=expense.location_captured_at,
    )


async def list_expenses(
    db: AsyncSession,
    since,
    cursor_token: str | None,
    page_size: int,
    base_url: str,
) -> IntegrationExpenseList:
    cursor = None
    if cursor_token:
        cursor = decode_cursor(cursor_token)

    rows, total = await list_completed_expenses(db, since, cursor, page_size)

    ttl = await get_config(db, "integration.signed_url_ttl_seconds", 900)

    items = []
    has_next = len(rows) > page_size
    page_rows = rows[:page_size]

    for expense in page_rows:
        ai_logs = await get_ai_usage_for_expense(db, expense.employee_id)
        items.append(build_expense_record(expense, base_url, ttl, ai_logs))

    next_cursor = None
    if has_next and page_rows:
        next_cursor = encode_cursor(page_rows[-1])

    return IntegrationExpenseList(
        items=items,
        next_cursor=next_cursor,
        total=total,
    )


async def get_expense(
    db: AsyncSession,
    device_uuid: str,
    base_url: str,
) -> ExpenseIntegrationRecord | None:
    expense = await get_completed_expense_by_uuid(db, device_uuid)
    if not expense:
        return None

    ttl = await get_config(db, "integration.signed_url_ttl_seconds", 900)
    ai_logs = await get_ai_usage_for_expense(db, expense.employee_id)
    return build_expense_record(expense, base_url, ttl, ai_logs)
