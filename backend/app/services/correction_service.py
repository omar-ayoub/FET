from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.correction import Correction
from app.schemas.corrections import BatchCorrectionsRequest


async def batch_ingest(
    db: AsyncSession,
    corrections: list,
    employee_id: int | None = None,
) -> dict[str, int]:
    """
    Batch insert corrections, skipping duplicates.
    Returns dict with synced_count and skipped_count.
    """
    synced_count = 0
    skipped_count = 0

    for item in corrections:
        result = await db.execute(
            select(Correction).where(
                Correction.expense_device_uuid == item.expense_device_uuid,
                Correction.field_name == item.field_name,
                Correction.ai_value == item.ai_value,
            )
        )
        existing = result.scalar_one_or_none()

        if existing:
            skipped_count += 1
            continue

        correction = Correction(
            expense_device_uuid=item.expense_device_uuid,
            field_name=item.field_name,
            ai_value=item.ai_value,
            human_value=item.human_value,
            employee_id=employee_id or getattr(item, "employee_id", None),
            created_at=item.created_at,
        )

        db.add(correction)
        try:
            await db.flush()
            synced_count += 1
        except IntegrityError:
            await db.rollback()
            skipped_count += 1

    await db.commit()

    return {"synced_count": synced_count, "skipped_count": skipped_count}
