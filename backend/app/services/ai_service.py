import json
import os
import re
import tempfile
import time
from fastapi import HTTPException
from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.config import settings
from app.ai_pricing import AIModel, calculate_cost
from app.schemas.ai import ExtractionResult, ProcessResponse
from app.services.audio import NormalizationService

logger = structlog.get_logger(__name__)

_openai_client = AsyncOpenAI(api_key=settings.openai_api_key, max_retries=settings.openai_max_retries)

ALLOWED_CATEGORIES = [
    "Food & Beverage",
    "Transport",
    "Supplies",
    "Venue",
    "Equipment",
    "Printing",
    "Staff",
    "Other",
]

# ── Arabic text utilities ─────────────────────────────────────────────────────

def normalize_arabic(text: str) -> str:
    """Normalize Arabic text for fuzzy matching.
    Strips diacritics, normalizes letter variants, removes the definite article.
    """
    # Remove tashkeel (diacritics U+0610–U+061A, U+064B–U+065F, U+0670)
    text = re.sub(r'[\u0610-\u061A\u064B-\u065F\u0670\u0671]', '', text)
    # Normalize all alef variants (أ إ آ ٱ) → ا
    text = re.sub(r'[أإآٱ]', 'ا', text)
    # Normalize ta marbuta ة → ه
    text = text.replace('ة', 'ه')
    # Normalize alef maqsura ى → ي
    text = text.replace('ى', 'ي')
    # Remove definite article ال at word boundaries
    text = re.sub(r'\bال', '', text)
    # Collapse whitespace
    text = ' '.join(text.split())
    return text.strip().lower()


# Arabic product/item words that should never appear as a vendor name.
# These are things you BUY, not stores you buy FROM.
_PRODUCT_WORDS_AR = {
    # Paper / stationery
    "ورق", "ورقه", "ورقة", "كراسه", "كراسة", "دفتر", "دفاتر",
    "قلم", "اقلام", "مطبوعات", "قرطاسيه", "قرطاسية",
    # Food / beverage
    "اكل", "طعام", "وجبه", "وجبة", "غداء", "عشاء", "فطار", "فطور",
    "قهوه", "قهوة", "شاي", "ماء", "ميه", "مياه", "عصير",
    "مشروب", "مشروبات", "سندوتش", "ساندوتش", "بيتزا",
    # Equipment / furniture
    "كرسي", "كراسي", "طاوله", "طاولة", "خيمه", "خيمة",
    "كاميرا", "ميكروفون", "شاشه", "شاشة", "سبيكر", "بروجيكتور",
    "ادوات", "معدات", "لوازم", "مستلزمات", "عده", "عدة",
    # Fuel / tickets
    "بنزين", "وقود", "تذكره", "تذكرة",
    # Generic product words
    "بضاعه", "بضاعة", "حاجه", "حاجة", "اشياء", "سلعه", "سلعة",
}

_PRODUCT_WORDS_NORMALIZED = {normalize_arabic(w) for w in _PRODUCT_WORDS_AR}


def is_product_not_vendor(text: str) -> bool:
    """Return True if the string looks like a product/item description rather than a store or person."""
    if not text or not text.strip():
        return True
    words = text.strip().split()
    normalized_words = {normalize_arabic(w) for w in words}
    overlap = normalized_words & _PRODUCT_WORDS_NORMALIZED
    # Flag if any word is a known product indicator
    return len(overlap) > 0


def fuzzy_match_vendor(vendor_text: str, glossary: list) -> str | None:
    """Try to match the AI-extracted vendor string against known glossary entries.
    Returns the canonical vendor name if a match is found, None otherwise.

    Matching strategy (in priority order):
    1. Exact match after Arabic normalization
    2. Exact match against any alias after normalization
    3. Substring match (handles partial names / abbreviations)
    """
    vendor_entries = [g for g in glossary if g.get("field_name") == "vendor"]
    if not vendor_entries or not vendor_text:
        return None

    normalized_input = normalize_arabic(vendor_text)
    if not normalized_input:
        return None

    best_match: str | None = None
    best_score = 0  # higher = more specific match

    for entry in vendor_entries:
        canonical = entry.get("canonical_value", "")
        aliases: list = entry.get("aliases", []) or []
        all_names = [canonical] + [str(a) for a in aliases if a]

        for name in all_names:
            normalized_name = normalize_arabic(name)
            if not normalized_name:
                continue

            if normalized_name == normalized_input:
                # Exact match — highest confidence
                return canonical

            # Substring match — use longest overlap as score
            if normalized_input in normalized_name:
                score = len(normalized_input)
                if score > best_score:
                    best_score = score
                    best_match = canonical
            elif normalized_name in normalized_input:
                score = len(normalized_name)
                if score > best_score:
                    best_score = score
                    best_match = canonical

    return best_match


def clean_vendor(raw_vendor: str | None, glossary: list) -> str | None:
    """Apply all vendor validation and normalization:
    1. Glossary fuzzy match → canonical name
    2. Product-word detection → null if it looks like an item, not a store
    3. Empty string guard
    """
    if not raw_vendor or not raw_vendor.strip():
        return None

    # Try glossary match first — highest confidence
    canonical = fuzzy_match_vendor(raw_vendor, glossary)
    if canonical:
        logger.info("vendor_matched_from_glossary", raw=raw_vendor, canonical=canonical)
        return canonical

    # Detect product-word hallucination
    if is_product_not_vendor(raw_vendor):
        logger.info("vendor_cleared_product_detected", raw=raw_vendor)
        return None

    # AI-provided vendor not in glossary but doesn't look like a product — keep it
    return raw_vendor.strip()


# ── Transcription ─────────────────────────────────────────────────────────────

async def transcribe(
    file_bytes: bytes,
    filename: str,
    *,
    employee_id: int | None = None,
    db: AsyncSession | None = None,
) -> str:
    from app.repositories.usage_repo import log_usage

    start_time = time.time()
    logger.info("transcription_started", filename=filename, file_size_bytes=len(file_bytes))

    try:
        response = await _openai_client.audio.transcriptions.create(
            model="gpt-4o-mini-transcribe",
            file=(filename, file_bytes),
            language="ar",
            prompt=(
                "هذا تسجيل صوتي لمصاريف شركة بالعامية المصرية. "
                "قد يذكر المتحدث مبالغ مالية، أماكن تسوق، وأصناف مشتريات. "
                "This is Egyptian Arabic dialect for expense recording."
            ),
        )

        # Capture actual token usage returned by the API (may be None on older SDK)
        usage = getattr(response, "usage", None)
        input_tokens = getattr(usage, "input_tokens", 0) or 0
        output_tokens = getattr(usage, "output_tokens", 0) or 0

        duration_ms = round((time.time() - start_time) * 1000, 2)
        logger.info(
            "transcription_completed",
            filename=filename,
            duration_ms=duration_ms,
            transcription_length=len(response.text),
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=calculate_cost(AIModel.GPT4O_MINI_TRANSCRIBE, input_tokens, output_tokens),
        )

        if db is not None:
            await log_usage(
                db,
                employee_id=employee_id,
                model=AIModel.GPT4O_MINI_TRANSCRIBE,
                operation="transcription",
                input_tokens=input_tokens,
                output_tokens=output_tokens,
            )

        return response.text
    except RateLimitError as e:
        logger.warning("transcription_rate_limit", filename=filename, error=str(e))
        raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
    except APIError as e:
        logger.error("transcription_api_error", filename=filename, error=str(e), status_code=getattr(e, 'status_code', None))
        raise HTTPException(status_code=503, detail="Transcription service temporarily unavailable")


# ── Extraction ────────────────────────────────────────────────────────────────

def map_category(raw: str) -> str:
    for category in ALLOWED_CATEGORIES:
        if raw == category:
            return category
    for category in ALLOWED_CATEGORIES:
        if raw.lower() == category.lower():
            return category
    return "Other"


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


async def extract(transcription: str, db: AsyncSession, *, employee_id: int | None = None) -> ExtractionResult:
    from app.repositories.context_repo import get_top_corrections, get_top_glossary_entries
    from app.repositories.usage_repo import log_usage

    start_time = time.time()
    corrections = await get_top_corrections(db)
    glossary = await get_top_glossary_entries(db)

    context_tokens = estimate_tokens(
        "\n".join([str(c) for c in corrections] + [str(g) for g in glossary])
    )
    logger.info(
        "extraction_started",
        transcription_length=len(transcription),
        corrections_count=len(corrections),
        glossary_count=len(glossary),
        context_tokens=context_tokens,
    )

    messages = build_extraction_prompt(transcription, corrections, glossary)

    # Only amount and category are truly required; vendor is optional
    required_fields = ["amount", "category"]

    try:
        response = await _openai_client.chat.completions.create(
            model="gpt-4o-mini",
            response_format={"type": "json_object"},
            messages=messages,
        )
        content = response.choices[0].message.content
        data = json.loads(content) if content else {}

        # Log token usage for first attempt
        usage = response.usage
        if usage:
            await log_usage(
                db,
                employee_id=employee_id,
                model=AIModel.GPT4O_MINI,
                operation="extraction",
                input_tokens=usage.prompt_tokens,
                output_tokens=usage.completion_tokens,
            )
    except RateLimitError as e:
        logger.warning("extraction_rate_limit", error=str(e))
        raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
    except APIError as e:
        logger.error("extraction_api_error", error=str(e))
        raise HTTPException(status_code=503, detail="Extraction service temporarily unavailable")
    except (json.JSONDecodeError, KeyError):
        data = {}

    # Retry only for genuinely missing required fields
    if not all(data.get(field) is not None for field in required_fields):
        missing = [f for f in required_fields if not data.get(f)]
        logger.warning("extraction_retry_triggered", missing_fields=missing)

        retry_messages = [
            {
                "role": messages[0]["role"],
                "content": (
                    "Your previous response was missing required fields. "
                    f"Missing: {', '.join(missing)}. "
                    "Respond only with valid JSON. vendor may be null if no store was mentioned. "
                    "Required: amount (number > 0), category (from the allowed list).\n\n"
                    + messages[0]["content"]
                ),
            },
            messages[1],
        ]

        try:
            response = await _openai_client.chat.completions.create(
                model="gpt-4o-mini",
                response_format={"type": "json_object"},
                messages=retry_messages,
            )
            content = response.choices[0].message.content
            data = json.loads(content) if content else {}

            # Log token usage for retry attempt separately
            usage = response.usage
            if usage:
                await log_usage(
                    db,
                    employee_id=employee_id,
                    model=AIModel.GPT4O_MINI,
                    operation="extraction_retry",
                    input_tokens=usage.prompt_tokens,
                    output_tokens=usage.completion_tokens,
                )
        except RateLimitError as e:
            logger.warning("extraction_retry_rate_limit", error=str(e))
            raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
        except APIError as e:
            logger.error("extraction_retry_api_error", error=str(e))
            raise HTTPException(status_code=503, detail="Extraction service temporarily unavailable")
        except (json.JSONDecodeError, KeyError):
            pass

    if not all(data.get(field) is not None for field in required_fields):
        duration_ms = round((time.time() - start_time) * 1000, 2)
        missing = [f for f in required_fields if not data.get(f)]
        logger.error("extraction_failed_after_retry", duration_ms=duration_ms, missing=missing)
        raise HTTPException(
            status_code=422,
            detail=f"Extraction failed: AI response missing required fields after retry: {missing}",
        )

    # ── Post-process: validate and clean extracted fields ─────────────────────

    amount = float(data["amount"])
    raw_vendor: str | None = data.get("vendor") or None
    category = map_category(str(data["category"]))
    project: str | None = str(data["project"]).strip() or None if data.get("project") else None
    notes: str | None = str(data["notes"]).strip() or None if data.get("notes") else None
    paid_personal: bool = bool(data.get("paid_with_personal_funds", False))

    # Clean vendor: glossary match → product detection → keep or null
    vendor = clean_vendor(raw_vendor, glossary)

    duration_ms = round((time.time() - start_time) * 1000, 2)
    logger.info(
        "extraction_completed",
        duration_ms=duration_ms,
        amount=amount,
        vendor=vendor,
        vendor_raw=raw_vendor,
        vendor_changed=vendor != raw_vendor,
        category=category,
        paid_personal=paid_personal,
        context_tokens=context_tokens,
    )

    return ExtractionResult(
        amount=amount,
        vendor=vendor,
        category=category,  # type: ignore[arg-type]  # map_category guarantees a valid Literal value
        project=project,
        notes=notes,
        paid_with_personal_funds=paid_personal,
    )


# ── Process (normalize → transcribe → extract) ───────────────────────────────

async def process(file_bytes: bytes, filename: str, db: AsyncSession, *, employee_id: int | None = None) -> ProcessResponse:
    in_fd = None
    in_path = None
    out_fd = None
    out_path = None

    ext = os.path.splitext(filename)[1] if "." in filename else ".webm"
    if not ext:
        ext = ".webm"

    try:
        in_fd, in_path = tempfile.mkstemp(suffix=ext)
        out_fd, out_path = tempfile.mkstemp(suffix=".wav")

        # Normalization phase
        try:
            with os.fdopen(in_fd, "wb") as f:
                f.write(file_bytes)
            in_fd = None

            service = NormalizationService()
            await service.validate_stream(in_path)
            await service.convert_to_wav(in_path, out_path)

            with open(out_path, "rb") as f:
                wav_bytes = f.read()
        except HTTPException:
            raise
        except Exception as e:
            logger.error(
                "process_normalization_failed",
                filename=filename,
                file_size_bytes=len(file_bytes),
                temp_suffix=ext,
                error_type=type(e).__name__,
                error=str(e),
            )
            raise HTTPException(
                status_code=400, detail=f"Audio normalization failed: {type(e).__name__}: {str(e)[:200]}"
            )

        # Transcription phase
        transcription = await transcribe(wav_bytes, "normalized.wav", employee_id=employee_id, db=db)

        # Extraction phase
        try:
            expense = await extract(transcription, db, employee_id=employee_id)
            return ProcessResponse(transcription=transcription, expense=expense, extraction_error=None)
        except HTTPException as e:
            if e.status_code == 422:
                logger.warning(
                    "process_extraction_failed",
                    transcription_length=len(transcription),
                    error=e.detail,
                )
                return ProcessResponse(
                    transcription=transcription,
                    expense=None,
                    extraction_error=e.detail,
                )
            raise
        except Exception as e:
            logger.error(
                "process_extraction_error",
                transcription_length=len(transcription),
                error_type=type(e).__name__,
                error=str(e),
            )
            return ProcessResponse(
                transcription=transcription,
                expense=None,
                extraction_error=f"{type(e).__name__}: {str(e)[:200]}",
            )

    finally:
        for fd in (in_fd, out_fd):
            if fd is not None:
                try:
                    os.close(fd)
                except OSError:
                    pass
        for path in (in_path, out_path):
            if path and os.path.exists(path):
                try:
                    os.unlink(path)
                except (OSError, FileNotFoundError):
                    pass


# ── Prompt builder ────────────────────────────────────────────────────────────

def build_extraction_prompt(transcription: str, corrections: list, glossary: list) -> list:
    TOKEN_BUDGET = 1500

    # Build vendor list from glossary for contextual hint in prompt
    vendor_entries = [g for g in glossary if g.get("field_name") == "vendor"]
    known_vendors = [g.get("canonical_value", "") for g in vendor_entries if g.get("canonical_value")]

    system_prompt = (
        "You are an Egyptian Arabic expense extraction assistant for a field expense tracking app.\n\n"

        "── CRITICAL: VENDOR vs PRODUCT DISTINCTION ──────────────────────────────\n"
        "vendor = the STORE or PERSON who received the money.\n"
        "        Examples: Carrefour, Metro, Spinneys, a supplier's name, a taxi service.\n"
        "product = WHAT was bought (paper, coffee, chairs, printing). NEVER put in vendor field.\n"
        "Rule: if the speaker says WHAT they bought but NOT WHERE → vendor must be null.\n\n"

        "── WHEN VENDOR IS NULL (no store mentioned) ─────────────────────────────\n"
        "• 'اشتريت ورق بخمسمية' → vendor=null  (bought paper, store unknown)\n"
        "• 'دفعت بميت جنيه على أكل' → vendor=null  (spent 100 on food, no place named)\n"
        "• 'اشتريت كراسي بألفين' → vendor=null  (bought chairs, no store)\n"
        "• 'طبعت ورق بخمسة وعشرين' → vendor=null  (printed paper, no shop named)\n\n"

        "── WHEN VENDOR IS KNOWN ─────────────────────────────────────────────────\n"
        "• 'دفعت ٣٠٠ في كارفور' → vendor='Carrefour'\n"
        "• 'كريم أخد ١٥٠' → vendor='Careem'\n"
        "• 'فاتورة المطعم ٢٠٠' → vendor='المطعم'\n"
        "• 'اشتريت من سبينس بضاعة بـ٥٠٠' → vendor='Spinneys'\n"
        "• 'أبو حسن أخد ٨٠ جنيه' → vendor='أبو حسن'\n\n"

        "── PAID WITH PERSONAL FUNDS ─────────────────────────────────────────────\n"
        "Set paid_with_personal_funds=true when you hear:\n"
        "'من جيبي', 'من فلوسي', 'من عندي', 'دفعت من جيبي', 'فلوسي الخاصة',\n"
        "'ماكنش معايا فلوس الشركة', 'ماعندناش كاش', 'من حسابي الخاص'\n\n"

        "── EGYPTIAN ARABIC NUMBER WORDS ─────────────────────────────────────────\n"
        "بخمسمية/خمسمية=500  بميت/بمية/ميت=100  بألف=1000  بتلتميت=300\n"
        "بأربعميت=400  باتنين ألف=2000  بخمسة وعشرين=25  بعشرة=10\n\n"

        f"Allowed categories: {', '.join(ALLOWED_CATEGORIES)}.\n\n"

        "Return ONLY valid JSON:\n"
        "{\n"
        '  "amount": number (required, > 0),\n'
        '  "vendor": string or null (null when no store mentioned),\n'
        '  "category": one of the allowed categories (required),\n'
        '  "project": string or null,\n'
        '  "notes": string or null,\n'
        '  "paid_with_personal_funds": boolean\n'
        "}"
    )

    if known_vendors:
        vendor_hint = "\n\n── KNOWN VENDORS IN THIS ORGANIZATION ───────────────────────────────────\n"
        vendor_hint += "Prefer these exact spellings when you detect them:\n"
        vendor_hint += "\n".join(f"• {v}" for v in known_vendors[:20])
        system_prompt += vendor_hint

    # Inject corrections and glossary context within token budget
    sorted_corrections = sorted(corrections, key=lambda x: x.get("frequency", 0), reverse=True)
    sorted_glossary = sorted(glossary, key=lambda x: x.get("usage_count", 0), reverse=True)

    def serialize_correction(c: dict) -> str:
        return (
            f'- {c["field_name"]}: "{c["ai_value"]}" should be "{c["human_value"]}" '
            f'(seen {c["frequency"]} times)'
        )

    def serialize_glossary(g: dict) -> str:
        aliases_str = ", ".join(g["aliases"]) if g.get("aliases") else "none"
        return f'- {g["field_name"]}: "{g["canonical_value"]}" (aliases: {aliases_str})'

    kept_corrections: list = []
    kept_glossary: list = []

    for corr in sorted_corrections:
        test_str = "\n".join([serialize_correction(c) for c in kept_corrections + [corr]])
        if estimate_tokens(test_str) <= TOKEN_BUDGET // 2:
            kept_corrections.append(corr)
        else:
            break

    for entry in sorted_glossary:
        test_str = "\n".join([serialize_glossary(g) for g in kept_glossary + [entry]])
        if estimate_tokens(test_str) <= TOKEN_BUDGET // 2:
            kept_glossary.append(entry)
        else:
            break

    if kept_corrections:
        system_prompt += "\n\n── PAST CORRECTIONS (apply these) ──────────────────────────────────────\n"
        system_prompt += "\n".join(serialize_correction(c) for c in kept_corrections)

    if kept_glossary:
        system_prompt += "\n\n── KNOWN ENTITIES (canonical names to prefer) ───────────────────────────\n"
        system_prompt += "\n".join(serialize_glossary(g) for g in kept_glossary)

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": transcription},
    ]
