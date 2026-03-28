# Feature Specification: AI Transcription & Extraction Pipeline

**Feature Branch**: `008-ai-transcription-extraction`
**Created**: 2026-03-27
**Status**: Draft
**Input**: User description: "AI Transcription & Extraction Pipeline — Module 8 of 11 for Pillars Voice Ops."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voice Recording Transcribed to Arabic Text (Priority: P1)

A field agent submits a normalized audio file (already converted to 16kHz mono WAV) and receives a verbatim Arabic transcription. This is the most fundamental step — without it, extraction cannot happen.

**Why this priority**: Transcription is the entry point of the AI pipeline. Every downstream capability depends on an accurate Arabic transcription being returned.

**Independent Test**: Can be tested by POSTing a known Arabic audio clip and confirming the returned text matches expected Arabic speech content.

**Acceptance Scenarios**:

1. **Given** a valid JWT and a normalized WAV audio file with clear Arabic speech, **When** the agent submits it to the transcription endpoint, **Then** the system returns a raw Arabic transcription string with no interpretation or restructuring.
2. **Given** a valid JWT and a WAV file with very quiet or garbled audio, **When** submitted for transcription, **Then** the system returns whatever partial transcription is possible (or an empty string) with no crash.
3. **Given** an expired or missing JWT, **When** the transcription endpoint is called, **Then** the system rejects the request with an authentication error.

---

### User Story 2 - Arabic Transcription Structured into Expense Fields (Priority: P1)

A field supervisor needs the raw Arabic transcription converted into a structured expense record — amount, vendor, category, and optional project/notes — without manually parsing the voice note.

**Why this priority**: Structuring data is the core business value of this feature. Without it, the transcription is raw text with no actionable output.

**Independent Test**: Can be tested by POSTing a known Arabic transcription string to the extraction endpoint and verifying the returned JSON matches expected field values.

**Acceptance Scenarios**:

1. **Given** a valid JWT and an Arabic transcription describing a food expense, **When** submitted for extraction, **Then** the system returns a structured object with correct amount, vendor, and category set to "Food & Beverage".
2. **Given** a transcription containing ambiguous or incomplete information, **When** extracted, **Then** the system returns best-effort values for present fields and `null` for absent optional fields (project, notes).
3. **Given** an invalid or empty transcription string, **When** extraction is attempted, **Then** the system returns a structured error response without crashing.
4. **Given** the AI returns a malformed JSON response on the first attempt, **When** the system detects this, **Then** it re-prompts once and returns the corrected result.

---

### User Story 3 - Context-Aware Extraction Using Past Corrections and Glossary (Priority: P2)

A returning user benefits from the system recognizing vendor names and expense categories that were previously corrected or defined in the entity glossary, reducing extraction errors over time.

**Why this priority**: This is the learning/personalization layer. It elevates accuracy for existing users but is not required for basic functionality.

**Independent Test**: Can be tested by seeding corrections and glossary entries in the database, then verifying that a transcription mentioning a known entity resolves to the expected vendor name/category.

**Acceptance Scenarios**:

1. **Given** 10 or more past corrections in the database, **When** an extraction request is made, **Then** the top 10 most-frequently-corrected entries are injected into the AI prompt as context.
2. **Given** 30 or more glossary entries, **When** an extraction request is made, **Then** the top 30 most-used entries are included in the AI prompt as known entities.
3. **Given** combined corrections and glossary exceed 1500 tokens of context, **When** building the prompt, **Then** the lowest-frequency entries are truncated first until the budget is respected.

---

### User Story 4 - One-Shot Voice-to-Expense Processing (Priority: P2)

A field agent wants to submit a raw audio recording and receive a fully structured expense record in a single API call, without manually calling transcription and extraction separately.

**Why this priority**: Simplifies the client integration and reduces latency for the mobile app. Normalizing, transcribing, and extracting in one call is the production-ready flow.

**Independent Test**: Can be tested by submitting a raw audio file to the combined process endpoint and verifying both the transcription text and the structured expense JSON are returned in a single response.

**Acceptance Scenarios**:

1. **Given** a valid JWT and a raw audio file (any supported format), **When** submitted to the combined process endpoint, **Then** the system normalizes the audio, transcribes it to Arabic, extracts structured data, and returns both the transcription and the expense fields.
2. **Given** the audio normalization step fails (unsupported format), **When** the combined endpoint is called, **Then** the system returns an error without proceeding to transcription or extraction.
3. **Given** the transcription step succeeds but extraction fails after retry, **When** the combined endpoint is called, **Then** the system returns the transcription text along with an extraction error indicator so the transcription is not lost.

---

### Edge Cases

- What happens when the OpenAI transcription service returns a rate limit error? The system must retry with exponential backoff before surfacing an error to the caller.
- What happens when the AI extraction returns JSON missing required fields (e.g., no `amount`)? The system should return whatever fields are present; if amount is absent, re-prompt once.
- What happens when the glossary or corrections table is empty? The system must proceed with extraction using no injected context — the prompt must still be well-formed.
- What happens when a returned category does not match the allowed list? The system must map to "Other" rather than returning an invalid category.
- What happens when audio submitted to the combined endpoint exceeds the transcription service's file size limit? The system must reject with a clear payload-too-large error before calling the AI service.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST expose a transcription endpoint that accepts a normalized WAV audio file and returns a raw Arabic transcription string.
- **FR-002**: System MUST expose an extraction endpoint that accepts an Arabic transcription string and returns a structured expense object with fields: amount (number), vendor (string), category (string), project (string or null), notes (string or null).
- **FR-003**: System MUST constrain the `category` field to exactly: Food & Beverage, Transport, Supplies, Venue, Equipment, Printing, Staff, Other.
- **FR-004**: System MUST expose a combined processing endpoint that normalizes audio, transcribes it, and extracts structured data in a single call, returning both transcription text and the structured expense object.
- **FR-005**: System MUST dynamically construct the extraction prompt by injecting the top 10 corrections (by correction frequency, deduplicated) as a PAST CORRECTIONS section.
- **FR-006**: System MUST dynamically construct the extraction prompt by injecting the top 30 glossary entries (by usage count) as a KNOWN ENTITIES section.
- **FR-007**: System MUST cap the total injected context (corrections + glossary) at 1500 tokens, truncating lowest-frequency entries first when the budget is exceeded.
- **FR-008**: System MUST retry extraction once with a re-prompt when the AI returns an unparseable or structurally invalid JSON response.
- **FR-009**: System MUST retry AI calls with exponential backoff when a rate limit response is received from the AI provider, before returning an error to the caller.
- **FR-010**: All three endpoints (transcribe, extract, process) MUST require a valid authenticated session — unauthenticated requests must be rejected.
- **FR-011**: System MUST return the transcription text even when extraction fails in the combined endpoint, so the transcription is not lost.

### Key Entities

- **Transcription Request**: An audio file submitted for conversion to Arabic text; associated with an authenticated user session.
- **Extraction Request**: A raw Arabic text string submitted for structured parsing; associated with an authenticated user session.
- **Expense Extraction Result**: A structured record with: amount (required numeric), vendor (required string), category (required, constrained to allowed list), project (optional string), notes (optional string).
- **Extraction Prompt Context**: Dynamically assembled context block combining past corrections and glossary entries, token-budgeted to 1500 tokens maximum.
- **Past Correction**: A previously recorded correction entry with a frequency count, used to improve future extractions.
- **Glossary Entry**: A known entity (vendor, project name, etc.) with a usage count, injected into the extraction prompt to improve recognition accuracy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A field agent can submit an Arabic voice recording and receive a fully structured expense record within 10 seconds under normal network conditions.
- **SC-002**: The extraction pipeline correctly identifies all five expense fields for at least 90% of clear, well-formed Arabic voice inputs in acceptance testing.
- **SC-003**: The system gracefully recovers from a single malformed AI response without surfacing an error to the caller — re-prompt succeeds at least 95% of the time in testing.
- **SC-004**: Context injection never causes prompt assembly to fail or exceed the 1500-token cap — verified across 100% of extraction calls in the test suite.
- **SC-005**: All three endpoints reject unauthenticated requests 100% of the time, confirmed by the test suite.
- **SC-006**: The combined process endpoint returns the partial transcription result even when extraction fails, ensuring zero transcription data loss.

## Assumptions

- Audio files submitted directly to the transcription endpoint are assumed to already be normalized to 16kHz mono WAV format (handled by Module 7). The combined endpoint performs normalization internally before transcribing.
- Token counting for the 1500-token cap uses an approximate word/character heuristic rather than an exact tokenizer for v1 — this is acceptable given the safety margin built into the cap.
- The AI provider API key is available as an environment variable and does not require UI configuration.
- The corrections table and entity_glossary table from the existing database schema are the source of context injection data — no new tables are introduced by this module.
- Rate limit retry with backoff is handled at the service layer; no separate queue or background worker is introduced for v1.
- The re-prompt strategy for invalid JSON sends the same transcription with an explicit instruction to respond only with valid JSON — it does not modify the original transcription text.

## Dependencies

- **Module 2**: PostgreSQL database with corrections and entity_glossary tables containing frequency/usage_count columns.
- **Module 3**: JWT authentication middleware — all endpoints require a valid token.
- **Module 7**: Audio normalization service — the combined endpoint delegates to Module 7's normalization logic before transcribing.
