from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.correction import Correction
from app.models.entity_glossary import EntityGlossary


async def get_top_corrections(db: AsyncSession):
    query = (
        select(
            Correction.field_name,
            Correction.ai_value,
            Correction.human_value,
            func.count().label("frequency"),
        )
        .group_by(Correction.field_name, Correction.ai_value, Correction.human_value)
        .order_by(func.count().desc())
        .limit(10)
    )
    result = await db.execute(query)
    corrections = result.all()
    return [
        {
            "field_name": row.field_name,
            "ai_value": row.ai_value,
            "human_value": row.human_value,
            "frequency": row.frequency,
        }
        for row in corrections
    ]


async def get_top_glossary_entries(db: AsyncSession):
    query = (
        select(EntityGlossary.field_name, EntityGlossary.canonical_value, EntityGlossary.aliases)
        .where(EntityGlossary.is_active == True)
        .order_by(EntityGlossary.usage_count.desc())
        .limit(30)
    )
    result = await db.execute(query)
    glossary = result.all()
    return [
        {
            "field_name": row.field_name,
            "canonical_value": row.canonical_value,
            "aliases": row.aliases,
        }
        for row in glossary
    ]
