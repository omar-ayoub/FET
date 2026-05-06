"""CLI to seed the app_config table from hardcoded defaults.

Usage:
    python -m app.cli.seed_config
"""

import asyncio

from app.database import create_db_engine, get_session_maker, close_db_engine
from app.services.config_service import upsert_config
from app.prompts import (
    ALLOWED_CATEGORIES,
    TRANSCRIPTION_HINT,
    EXTRACTION_SYSTEM,
    EXTRACTION_RETRY_PREFIX,
    KNOWN_VENDORS_HEADER,
    PAST_CORRECTIONS_HEADER,
    KNOWN_ENTITIES_HEADER,
)
from app.ai_pricing import PRICING, AIModel


# All config entries to seed: (key, value, description, category)
SEED_ENTRIES: list[tuple[str, object, str, str]] = [
    # -- Prompts --
    (
        "prompt.transcription_hint",
        TRANSCRIPTION_HINT,
        "Context hint passed to gpt-4o-mini-transcribe for Egyptian Arabic audio",
        "prompt",
    ),
    (
        "prompt.extraction_system",
        EXTRACTION_SYSTEM,
        "System prompt for expense extraction (chat completion). Contains {allowed_categories} placeholder.",
        "prompt",
    ),
    (
        "prompt.extraction_retry_prefix",
        EXTRACTION_RETRY_PREFIX,
        "Prepended to system prompt on retry when required fields are missing. Contains {missing_fields} placeholder.",
        "prompt",
    ),
    (
        "prompt.known_vendors_header",
        KNOWN_VENDORS_HEADER,
        "Header appended before the known vendors list in extraction prompt",
        "prompt",
    ),
    (
        "prompt.past_corrections_header",
        PAST_CORRECTIONS_HEADER,
        "Header appended before past corrections list in extraction prompt",
        "prompt",
    ),
    (
        "prompt.known_entities_header",
        KNOWN_ENTITIES_HEADER,
        "Header appended before known entities list in extraction prompt",
        "prompt",
    ),
    # -- AI settings --
    (
        "ai.allowed_categories",
        ALLOWED_CATEGORIES,
        "Expense categories the AI can assign. Sync with frontend i18n keys.",
        "ai",
    ),
    (
        "ai.pricing.gpt4o_mini_transcribe_input",
        PRICING[AIModel.GPT4O_MINI_TRANSCRIBE].input_usd_per_token,
        "USD cost per input token for gpt-4o-mini-transcribe",
        "ai",
    ),
    (
        "ai.pricing.gpt4o_mini_input",
        PRICING[AIModel.GPT4O_MINI].input_usd_per_token,
        "USD cost per input token for gpt-4o-mini",
        "ai",
    ),
    (
        "ai.pricing.gpt4o_mini_output",
        PRICING[AIModel.GPT4O_MINI].output_usd_per_token,
        "USD cost per output token for gpt-4o-mini",
        "ai",
    ),
    (
        "ai.max_retries",
        3,
        "Max retries for OpenAI API calls",
        "ai",
    ),
    (
        "ai.max_file_size_mb",
        25,
        "Max audio file size in MB",
        "ai",
    ),
    # -- Feature flags --
    (
        "feature.camera_capture_enabled",
        True,
        "Enable photo attachment on expense recording",
        "feature",
    ),
    (
        "feature.own_money_toggle_enabled",
        True,
        "Enable 'paid with own money' toggle on ReviewForm",
        "feature",
    ),
    (
        "feature.status_labels_default",
        False,
        "Default value for per-card status labels in expense list",
        "feature",
    ),
    # -- Frontend configuration --
    (
        "frontend.default_language",
        "ar",
        "Default language for new users (ar or en)",
        "frontend",
    ),
    (
        "frontend.default_theme",
        "system",
        "Default theme for new users (light, dark, or system)",
        "frontend",
    ),
    (
        "frontend.max_recording_duration_seconds",
        120,
        "Maximum voice recording duration in seconds",
        "frontend",
    ),
    (
        "frontend.sync_max_retries",
        10,
        "Max sync retries before marking expense as permanently failed",
        "frontend",
    ),
    (
        "frontend.auto_purge_days",
        30,
        "Days after sync before auto-purging expenses from local DB",
        "frontend",
    ),
    # -- Integration --
    (
        "integration.rate_limit_per_minute",
        60,
        "Per-key rate limit for integration API (requests per minute)",
        "integration",
    ),
    (
        "integration.signed_url_ttl_seconds",
        900,
        "Signed URL time-to-live in seconds for integration file access",
        "integration",
    ),
    (
        "integration.max_page_size",
        200,
        "Maximum page size for integration expense listing",
        "integration",
    ),
    (
        "integration.default_page_size",
        50,
        "Default page size for integration expense listing",
        "integration",
    ),
]


async def _seed() -> None:
    create_db_engine()
    session_maker = get_session_maker()

    async with session_maker() as session:
        created = 0
        updated = 0
        for key, value, description, category in SEED_ENTRIES:
            _, is_new = await upsert_config(
                session, key, value, description=description, category=category
            )
            if is_new:
                created += 1
            else:
                updated += 1
        await session.commit()

    await close_db_engine()
    print(f"Config seeded: {created} created, {updated} updated.")


def main() -> None:
    asyncio.run(_seed())


if __name__ == "__main__":
    main()
