# Research: AI Transcription & Extraction Pipeline

**Branch**: `008-ai-transcription-extraction` | **Date**: 2026-03-27

## 1. OpenAI Transcription API — gpt-4o-mini-transcribe

**Decision**: Use `gpt-4o-mini-transcribe` model via `/v1/audio/transcriptions` endpoint with `language="ar"` and an Egyptian Arabic dialect hint in `prompt` parameter.

**Rationale**: Constitution §VIII mandates this model explicitly. The `prompt` parameter (up to 224 tokens) is the correct mechanism for dialect hints with the Whisper-family API — it biases decoding toward expected vocabulary without requiring fine-tuning.

**Key API facts**:
- Endpoint: `POST /v1/audio/transcriptions`
- Max file size: 25 MB (must validate before calling — spec edge case requirement)
- Required parameter `response_format="text"` returns a plain string, cleanest for our use
- `language="ar"` forces Arabic decoding, preventing language auto-detection errors on short clips
- OpenAI Python SDK: `client.audio.transcriptions.create(model=..., file=..., language="ar", prompt=...)`

**Alternatives considered**: `whisper-1` — rejected because constitution bans it; `gpt-4o-audio-preview` — rejected as too expensive for batch transcription.

---

## 2. OpenAI Extraction — gpt-4o-mini via Chat Completions

**Decision**: Use `gpt-4o-mini` via `/v1/chat/completions` with `response_format={"type": "json_object"}` (JSON mode).

**Rationale**: JSON mode guarantees syntactically valid JSON responses, eliminating the most common class of parse failures. Constitution §VIII mandates `gpt-4o-mini`. JSON mode is available on this model.

**Structured output approach**: Use `response_format={"type": "json_object"}` (not the newer Structured Outputs / `response_format={"type": "json_schema"}`) for compatibility with `gpt-4o-mini` at this SDK version. The service layer validates field presence and re-prompts once on structural invalidity (missing required fields), not just JSON parse errors.

**Re-prompt strategy (FR-008)**: When the returned JSON is syntactically valid but structurally invalid (missing `amount`, `vendor`, or `category`), send a second request with the system message amended to: `"Your previous response was missing required fields. Respond only with valid JSON containing all required fields."`. The original transcription is unchanged.

**Alternatives considered**: `gpt-4o` — rejected (cost); `text-davinci-003` — deprecated.

---

## 3. Token Budget Implementation

**Decision**: Use an approximate heuristic of 4 characters per token (or equivalently ~0.75 tokens per word) for Arabic text. This is the standard GPT tokenizer approximation.

**Rationale**: Spec §Assumptions explicitly permits approximate heuristics for v1. Installing `tiktoken` adds a dependency and initialization latency; the 1500-token cap has a safety margin built in. The heuristic over-counts Arabic tokens slightly (Arabic characters tokenize to more tokens than Latin ones), making it conservative — which is correct behavior.

**Implementation**:
```python
def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)
```

**Truncation order**: Sort corrections and glossary entries ascending by frequency/usage_count. Remove from the bottom (lowest frequency) until the budget fits.

**Alternatives considered**: `tiktoken` exact counting — rejected per spec assumption; fixed character limit (6000 chars ≈ 1500 tokens) as a simpler proxy — rejected in favor of per-entry granularity for better budget use.

---

## 4. Retry & Backoff for OpenAI Rate Limits

**Decision**: Use the OpenAI Python SDK's built-in retry support (`max_retries` parameter on client instantiation, default 2) for rate limit (429) and transient server errors (5xx). Surface a 503 error to the caller after retries are exhausted.

**Rationale**: The OpenAI SDK already implements exponential backoff with jitter for these cases. Reimplementing this in application code duplicates logic. Spec FR-009 says "retry with exponential backoff before surfacing an error" — the SDK satisfies this.

**SDK configuration**:
```python
from openai import AsyncOpenAI
client = AsyncOpenAI(api_key=settings.openai_api_key, max_retries=3)
```

**Alternatives considered**: `tenacity` library for custom retry decorator — rejected because the SDK handles it natively; no-retry (fail fast) — rejected per FR-009.

---

## 5. Context Injection — Database Queries

**Decision**: Two async SQLAlchemy queries in `context_repo.py`:
1. Corrections: `SELECT field_name, ai_value, human_value, COUNT(*) as frequency FROM corrections GROUP BY field_name, ai_value, human_value ORDER BY frequency DESC LIMIT 10`
2. Glossary: `SELECT field_name, canonical_value, aliases FROM entity_glossary WHERE is_active = true ORDER BY usage_count DESC LIMIT 30`

**Rationale**: The corrections table lacks a `frequency` column — corrections are individual rows, so frequency must be derived by grouping. The entity_glossary has a `usage_count` column, so ORDER BY usage_count is direct.

**Token budget application**: After fetching, build the context strings, measure tokens, then truncate from the end (lowest frequency) until total ≤ 1500 tokens. The queries fetch the maximum limits; truncation is post-query.

**Edge case — empty tables**: When no rows are found, the context sections are simply omitted from the prompt. The prompt must remain well-formed without them (FR-003 edge case).

---

## 6. File Size Validation for Combined Endpoint

**Decision**: Validate the uploaded audio file is ≤ 25 MB before calling any AI service. Return HTTP 413 with a structured error if exceeded.

**Rationale**: OpenAI transcription API hard limit is 25 MB. Per the spec edge case: "reject with a clear payload-too-large error before calling the AI service." FastAPI's `UploadFile` does not enforce size limits by default.

**Implementation**: Read `file.size` (if available) or use `await file.read()` with a size check, then `await file.seek(0)` before passing to normalization.

---

## 7. Combined Endpoint — Partial Failure Handling

**Decision**: In `POST /api/ai/process`, if transcription succeeds but extraction fails after retry, return HTTP 200 with `transcription` populated and `expense` set to `null`, plus an `extraction_error` string field.

**Rationale**: FR-011 explicitly requires "return the transcription text even when extraction fails." Using HTTP 200 (not 207 or 422) keeps the client integration simple — the caller checks for `extraction_error` rather than HTTP status.

**Alternatives considered**: HTTP 207 Multi-Status — rejected as less intuitive for mobile clients; raising an exception and losing the transcription — rejected per FR-011.

---

## 8. Category Constraint Enforcement

**Decision**: After extraction, map the returned category to the closest allowed value. If no match, default to `"Other"`. Use exact-match first, then case-insensitive match.

**Allowed categories** (FR-003): `Food & Beverage`, `Transport`, `Supplies`, `Venue`, `Equipment`, `Printing`, `Staff`, `Other`

**Rationale**: The AI may return Arabic category names or slight variations. Server-side enforcement ensures the database always contains valid categories regardless of model output variance.
