from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.correction import Correction
from app.schemas.corrections import BatchCorrectionsRequest


async def batch_ingest(
    db: AsyncSession,
    corrections: list,
) -> dict[str, int]:
    """
    Batch insert corrections, skipping duplicates.
    Returns dict with synced_count and skipped_count.
    """
    synced_count = 0
    skipped_count = 0
    
    for item in corrections:
        # Check for duplicate by (expense_device_uuid, field_name, ai_value)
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
        
        # Create new correction
        correction = Correction(
            expense_device_uuid=item.expense_device_uuid,
            field_name=item.field_name,
            ai_value=item.ai_value,
            human_value=item.human_value,
            employee_id=item.employee_id,
            created_at=item.created_at,
        )
        
        db.add(correction)
        synced_count += 1
    
    await db.commit()
    
    return {"synced_count": synced_count, "skipped_count": skipped_count}
