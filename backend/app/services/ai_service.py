import json
import os
import tempfile
import time
from fastapi import HTTPException
from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy.ext.asyncio import AsyncSession

import structlog

from app.config import settings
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


async def transcribe(file_bytes: bytes, filename: str) -> str:
    start_time = time.time()

    logger.info(
        "transcription_started",
        filename=filename,
        file_size_bytes=len(file_bytes),
    )

    try:
        response = await _openai_client.audio.transcriptions.create(
            model="gpt-4o-mini-transcribe",
            file=(filename, file_bytes),
            language="ar",
            prompt="This is Egyptian Arabic dialect.",
        )
        duration_ms = round((time.time() - start_time) * 1000, 2)

        logger.info(
            "transcription_completed",
            filename=filename,
            duration_ms=duration_ms,
            transcription_length=len(response.text),
        )

        return response.text
    except RateLimitError as e:
        logger.warning(
            "transcription_rate_limit",
            filename=filename,
            error=str(e),
        )
        raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
    except APIError as e:
        logger.error(
            "transcription_api_error",
            filename=filename,
            error=str(e),
        )
        raise HTTPException(status_code=503, detail="Transcription service temporarily unavailable")


async def extract(transcription: str, db: AsyncSession) -> ExtractionResult:
    from app.repositories.context_repo import get_top_corrections, get_top_glossary_entries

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

    try:
        response = await _openai_client.chat.completions.create(
            model="gpt-4o-mini", response_format={"type": "json_object"}, messages=messages
        )
        content = response.choices[0].message.content
        data = json.loads(content) if content else {}
    except RateLimitError as e:
        logger.warning("extraction_rate_limit", error=str(e))
        raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
    except APIError as e:
        logger.error("extraction_api_error", error=str(e))
        raise HTTPException(status_code=503, detail="Extraction service temporarily unavailable")
    except (json.JSONDecodeError, KeyError):
        data = {}

    required_fields = ["amount", "vendor", "category"]
    if not all(data.get(field) is not None for field in required_fields):
        logger.warning(
            "extraction_retry_triggered",
            missing_fields=[f for f in required_fields if not data.get(f)],
        )

        retry_messages = [
            {"role": messages[0]["role"], "content": (
                "Your previous response was missing required fields. Respond only with valid JSON containing all required fields: "
                "amount, vendor, category, project, notes.\n\n" + messages[0]["content"]
            )},
            messages[1],
        ]

        try:
            response = await _openai_client.chat.completions.create(
                model="gpt-4o-mini", response_format={"type": "json_object"}, messages=retry_messages
            )
            content = response.choices[0].message.content
            data = json.loads(content) if content else {}
        except RateLimitError as e:
            logger.warning("extraction_retry_rate_limit", error=str(e))
            raise HTTPException(status_code=429, detail="AI service rate limit exceeded. Please retry later.")
        except APIError as e:
            logger.error("extraction_retry_api_error", error=str(e))
            raise HTTPException(status_code=503, detail="Extraction service temporarily unavailable")
        except (json.JSONDecodeError, KeyError):
            duration_ms = round((time.time() - start_time) * 1000, 2)
            logger.error(
                "extraction_failed_after_retry",
                duration_ms=duration_ms,
            )
            raise HTTPException(
                status_code=422, detail="Extraction failed: AI response missing required fields after retry"
            )

    if not all(data.get(field) is not None for field in required_fields):
        duration_ms = round((time.time() - start_time) * 1000, 2)
        logger.error(
            "extraction_failed_after_retry",
            duration_ms=duration_ms,
            missing_or_null=[f for f in required_fields if not data.get(f)],
        )
        raise HTTPException(
            status_code=422, detail="Extraction failed: AI response missing required fields after retry"
        )

    amount = float(data["amount"])
    vendor = str(data["vendor"])
    category = map_category(str(data["category"]))
    project = str(data["project"]) if data.get("project") else None
    notes = str(data["notes"]) if data.get("notes") else None

    duration_ms = round((time.time() - start_time) * 1000, 2)

    logger.info(
        "extraction_completed",
        duration_ms=duration_ms,
        amount=amount,
        vendor=vendor,
        category=category,
        context_tokens=context_tokens,
    )

    return ExtractionResult(amount=amount, vendor=vendor, category=category, project=project, notes=notes)


async def process(file_bytes: bytes, filename: str, db: AsyncSession) -> ProcessResponse:
    in_fd = None
    in_path = None
    out_fd = None
    out_path = None

    # Preserve original file extension so ffmpeg can detect the format
    ext = os.path.splitext(filename)[1] if "." in filename else ".webm"
    if not ext:
        ext = ".webm"

    try:
        in_fd, in_path = tempfile.mkstemp(suffix=ext)
        out_fd, out_path = tempfile.mkstemp(suffix=".wav")

        # --- Normalization phase ---
        try:
            with os.fdopen(in_fd, "wb") as f:
                f.write(file_bytes)
            in_fd = None  # fdopen closed the fd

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

        # --- Transcription phase ---
        transcription = await transcribe(wav_bytes, "normalized.wav")

        # --- Extraction phase ---
        try:
            expense = await extract(transcription, db)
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


def build_extraction_prompt(transcription: str, corrections: list, glossary: list) -> list:
    TOKEN_BUDGET = 1500

    sorted_corrections = sorted(corrections, key=lambda x: x["frequency"], reverse=True)
    sorted_glossary = sorted(glossary, key=lambda x: x.get("usage_count", 0), reverse=True)

    def serialize_correction(c):
        return f'- {c["field_name"]}: "{c["ai_value"]}" should be "{c["human_value"]}" (seen {c["frequency"]} times)'

    def serialize_glossary(g):
        aliases_str = ", ".join(g["aliases"]) if g["aliases"] else "none"
        return f'- {g["field_name"]}: "{g["canonical_value"]}" (also known as: {aliases_str})'

    kept_corrections = []
    kept_glossary = []

    for corr in sorted_corrections:
        test_corrections = kept_corrections + [corr]
        test_glossary = kept_glossary

        test_corrections_str = "\n".join([serialize_correction(c) for c in test_corrections])
        test_glossary_str = "\n".join([serialize_glossary(g) for g in test_glossary])

        corrections_tokens = estimate_tokens("\n\nPAST CORRECTIONS (use these to correct AI mistakes):\n" + test_corrections_str) if test_corrections else 0
        glossary_tokens = estimate_tokens("\n\nKNOWN ENTITIES (canonical names to prefer):\n" + test_glossary_str) if test_glossary else 0

        if corrections_tokens + glossary_tokens <= TOKEN_BUDGET:
            kept_corrections.append(corr)
        else:
            break

    for entry in sorted_glossary:
        test_corrections = kept_corrections
        test_glossary = kept_glossary + [entry]

        test_corrections_str = "\n".join([serialize_correction(c) for c in test_corrections])
        test_glossary_str = "\n".join([serialize_glossary(g) for g in test_glossary])

        corrections_tokens = estimate_tokens("\n\nPAST CORRECTIONS (use these to correct AI mistakes):\n" + test_corrections_str) if test_corrections else 0
        glossary_tokens = estimate_tokens("\n\nKNOWN ENTITIES (canonical names to prefer):\n" + test_glossary_str) if test_glossary else 0

        if corrections_tokens + glossary_tokens <= TOKEN_BUDGET:
            kept_glossary.append(entry)
        else:
            break

    system_prompt = (
        "You are an Arabic expense extraction assistant. Extract expense fields from Arabic transcription below.\n"
        "Return only valid JSON with these fields: amount (number), vendor (string), category (string), project (string or null), notes (string or null).\n\n"
        f"Allowed categories: {', '.join(ALLOWED_CATEGORIES)}.\n"
        "Speech input is Egyptian Arabic dialect. Extract amounts as numeric values (no currency symbols)."
    )

    if kept_corrections:
        corrections_section = "\n\nPAST CORRECTIONS (use these to correct AI mistakes):\n"
        for corr in kept_corrections:
            corrections_section += serialize_correction(corr) + "\n"
        system_prompt += corrections_section

    if kept_glossary:
        glossary_section = "\n\nKNOWN ENTITIES (canonical names to prefer):\n"
        for entry in kept_glossary:
            glossary_section += serialize_glossary(entry) + "\n"
        system_prompt += glossary_section

    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": transcription}]
    return messages
