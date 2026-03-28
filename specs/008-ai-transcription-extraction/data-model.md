# Data Model: AI Transcription & Extraction Pipeline

**Branch**: `008-ai-transcription-extraction` | **Date**: 2026-03-27

## Overview

Module 8 introduces **no new database tables**. It reads from existing tables (`corrections`, `entity_glossary`) to build dynamic prompts and returns structured data via API responses. All entities described here are **Pydantic schemas** (request/response) and **in-memory data structures** (prompt context).

---

## Pydantic Schemas (`backend/app/schemas/ai.py`)

### TranscribeResponse

Returned by `POST /api/ai/transcribe`.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `transcription` | `str` | Yes | Raw Arabic transcription text from the AI model |

### ExtractRequest

Request body for `POST /api/ai/extract`.

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `transcription` | `str` | Yes | Min length 1; non-empty Arabic text to extract expense fields from |

### ExtractionResult

Returned by `POST /api/ai/extract` and embedded in `ProcessResponse`.

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `amount` | `float` | Yes | Must be > 0 |
| `vendor` | `str` | Yes | Non-empty string |
| `category` | `str` | Yes | Must be one of: `Food & Beverage`, `Transport`, `Supplies`, `Venue`, `Equipment`, `Printing`, `Staff`, `Other` |
| `project` | `str \| None` | No | Optional project name; `null` when not present in transcription |
| `notes` | `str \| None` | No | Optional additional notes; `null` when not present |

**Category constraint** is enforced server-side after AI response — invalid AI values map to `"Other"`.

### ProcessResponse

Returned by `POST /api/ai/process`.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `transcription` | `str` | Yes | Raw Arabic transcription (always present when transcription succeeds) |
| `expense` | `ExtractionResult \| None` | No | Structured expense; `null` when extraction fails |
| `extraction_error` | `str \| None` | No | Error message when extraction fails; `null` on success |

**Partial failure contract**: When extraction fails after retry, `transcription` is populated, `expense` is `null`, and `extraction_error` contains the reason. HTTP status remains 200.

---

## In-Memory Data Structures (Service Layer)

### ExtractionPromptContext

Assembled by `build_extraction_prompt()` in `ai_service.py` before each extraction call.

| Field | Type | Description |
|-------|------|-------------|
| `corrections` | `list[CorrectionEntry]` | Up to 10 entries, sorted by descending frequency |
| `glossary` | `list[GlossaryEntry]` | Up to 30 entries, sorted by descending usage_count |
| `total_estimated_tokens` | `int` | Sum of estimated tokens across all injected entries |

### CorrectionEntry (from `context_repo.py`)

| Field | Type | Source |
|-------|------|--------|
| `field_name` | `str` | `corrections.field_name` |
| `ai_value` | `str` | `corrections.ai_value` |
| `human_value` | `str` | `corrections.human_value` |
| `frequency` | `int` | `COUNT(*)` grouped by `(field_name, ai_value, human_value)` |

### GlossaryEntry (from `context_repo.py`)

| Field | Type | Source |
|-------|------|--------|
| `field_name` | `str` | `entity_glossary.field_name` |
| `canonical_value` | `str` | `entity_glossary.canonical_value` |
| `aliases` | `list[str]` | `entity_glossary.aliases` (JSONB) |
| `usage_count` | `int` | `entity_glossary.usage_count` |

---

## Existing Tables Read by This Module

### `corrections` (read-only)

Queried by `context_repo.get_top_corrections()` to build the PAST CORRECTIONS prompt section.

```sql
SELECT field_name, ai_value, human_value, COUNT(*) AS frequency
FROM corrections
GROUP BY field_name, ai_value, human_value
ORDER BY frequency DESC
LIMIT 10
```

### `entity_glossary` (read-only)

Queried by `context_repo.get_top_glossary_entries()` to build the KNOWN ENTITIES prompt section.

```sql
SELECT field_name, canonical_value, aliases
FROM entity_glossary
WHERE is_active = true
ORDER BY usage_count DESC
LIMIT 30
```

---

## Token Budget Algorithm

```
ALLOWED_CATEGORIES = ["Food & Beverage", "Transport", "Supplies", "Venue",
                       "Equipment", "Printing", "Staff", "Other"]
TOKEN_BUDGET = 1500

def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)

def apply_token_budget(corrections, glossary) -> tuple[list, list]:
    # Start with all entries, remove lowest-frequency first
    combined = [("correction", c) for c in reversed(corrections)]  # lowest freq first
    combined += [("glossary", g) for g in reversed(glossary)]      # lowest usage first

    total = sum(estimate_tokens(serialize(entry)) for _, entry in combined)

    while total > TOKEN_BUDGET and combined:
        _, removed = combined.pop(0)  # removes lowest-frequency entry
        total -= estimate_tokens(serialize(removed))

    kept_corrections = [c for t, c in combined if t == "correction"]
    kept_glossary = [g for t, g in combined if t == "glossary"]
    return kept_corrections, kept_glossary
```

**Empty table handling**: If corrections or glossary tables are empty, their respective prompt sections are omitted entirely. The core extraction prompt remains valid.

---

## Extraction Prompt Template

```
System:
You are an Arabic expense extraction assistant. Extract expense fields from the Arabic transcription below.
Return only valid JSON with these fields: amount (number), vendor (string), category (string), project (string or null), notes (string or null).

Allowed categories: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other.
Speech input is Egyptian Arabic dialect. Extract amounts as numeric values (no currency symbols).

[PAST CORRECTIONS section — omitted if corrections list is empty]
PAST CORRECTIONS (use these to correct AI mistakes):
- {field_name}: "{ai_value}" should be "{human_value}" (seen {frequency} times)
...

[KNOWN ENTITIES section — omitted if glossary list is empty]
KNOWN ENTITIES (canonical names to prefer):
- {field_name}: "{canonical_value}" (also known as: {aliases})
...

User:
{transcription}
```

**Re-prompt amendment** (on structural failure): System message is prepended with: `"Your previous response was missing required fields (amount, vendor, or category). Respond only with valid JSON containing all required fields: amount, vendor, category, project, notes."`

---

## Environment Variables Added

| Variable | Required | Description |
|----------|----------|-------------|
| `PILLARS_OPENAI_API_KEY` | YES | OpenAI API key for transcription and extraction |
| `PILLARS_OPENAI_MAX_RETRIES` | NO (default: 3) | Max SDK-level retries for rate limit / 5xx errors |
| `PILLARS_AI_MAX_FILE_SIZE_MB` | NO (default: 25) | Max audio file size in MB before rejecting upload |
