from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity_glossary import EntityGlossary
from app.schemas.glossary import GlossarySyncRequest


async def sync_entries(
    db: AsyncSession,
    entries: list,
) -> dict[str, int]:
    """
    Sync glossary entries with merge strategy.
    Returns dict with merged_count and created_count.
    """
    merged_count = 0
    created_count = 0
    
    for entry in entries:
        # Look up existing entry by (field_name, canonical_value)
        result = await db.execute(
            select(EntityGlossary).where(
                EntityGlossary.field_name == entry.field_name,
                EntityGlossary.canonical_value == entry.canonical_value,
            )
        )
        existing = result.scalar_one_or_none()
        
        if existing:
            # Merge: higher usage_count wins
            existing.usage_count = max(existing.usage_count, entry.usage_count)
            
            # Union aliases (deduplicated)
            merged_aliases = list(set(existing.aliases + entry.aliases))
            existing.aliases = merged_aliases
            
            # Max last_used_at
            if entry.last_used_at > existing.last_used_at:
                existing.last_used_at = entry.last_used_at
            
            merged_count += 1
        else:
            # Create new entry
            new_entry = EntityGlossary(
                field_name=entry.field_name,
                canonical_value=entry.canonical_value,
                aliases=entry.aliases,
                usage_count=entry.usage_count,
                last_used_at=entry.last_used_at,
                created_at=datetime.now(timezone.utc),
            )
            db.add(new_entry)
            created_count += 1
    
    await db.commit()
    
    return {"merged_count": merged_count, "created_count": created_count}
