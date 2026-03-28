# Feature Specification: Audio Normalization Service

**Feature Branch**: `007-audio-normalization`
**Created**: 2026-03-27
**Status**: Draft
**Input**: User description: "Audio Normalization Service — Implement the backend audio format normalization pipeline using ffmpeg."

## Clarifications

### Session 2026-03-27

- Q: What is the maximum allowed time for the conversion subprocess before it is forcibly terminated? → A: 30 seconds hard timeout per conversion request.
- Q: Should the normalize endpoint enforce rate limiting to prevent abuse of the CPU-intensive conversion pipeline? → A: Yes — 10 normalization requests per minute per authenticated user.
- Q: What events should be logged for observability of each normalization request? → A: Structured log entries for: input MIME type, input size, conversion duration, output size, and all errors.
- Q: Should there be an explicit maximum recording duration limit in addition to the 25MB file size cap? → A: No explicit duration limit — the 25MB input size cap is the primary guard for realistic field recordings.
- Q: What HTTP response headers should the normalized audio response carry? → A: `Content-Type: audio/wav` and `Content-Disposition: attachment; filename="normalized.wav"`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Submit Audio for Transcription-Ready Normalization (Priority: P1)

A field worker records an expense voice note on their mobile device (e.g., iOS Safari, Android Chrome). The app sends the raw audio to the backend, which converts it to a 16kHz mono WAV format suitable for the transcription API — regardless of the original format (m4a, webm, ogg, mp3, etc.).

**Why this priority**: This is the core value of the service. Without successful normalization, the transcription pipeline cannot function correctly, especially given the known Safari bug where non-WAV formats produce incomplete transcriptions.

**Independent Test**: Can be fully tested by uploading an m4a or webm audio file and verifying the service returns a valid 16kHz mono WAV binary blob with `Content-Type: audio/wav` and correct WAV headers.

**Acceptance Scenarios**:

1. **Given** a valid authenticated request with a webm audio file, **When** the file is submitted to the normalize endpoint, **Then** the service returns a 16kHz mono WAV file within 10 seconds with `Content-Type: audio/wav` and `Content-Disposition: attachment; filename="normalized.wav"`.
2. **Given** a valid m4a file recorded on iOS Safari, **When** submitted for normalization, **Then** the response audio plays correctly with no truncation and is in WAV format.
3. **Given** any supported audio format (mp3, ogg, flac, wav, m4a, webm), **When** submitted, **Then** the output is always a 16kHz mono WAV regardless of input format.

---

### User Story 2 - Reject Invalid or Oversized Files (Priority: P2)

A developer or client accidentally submits a non-audio file (e.g., a PDF or image) or a recording larger than 25MB. The service must reject it immediately with a clear, structured error describing why it was rejected.

**Why this priority**: Input validation prevents wasted processing resources, protects against abuse, and ensures downstream transcription calls are never made with incompatible data.

**Independent Test**: Can be tested independently by submitting a PDF file and a >25MB audio file, verifying both return structured 4xx error responses without invoking the conversion pipeline.

**Acceptance Scenarios**:

1. **Given** a file with a non-audio MIME type (e.g., `application/pdf`), **When** submitted to the normalize endpoint, **Then** the service returns a structured error identifying the unsupported format.
2. **Given** an audio file exceeding 25MB, **When** submitted, **Then** the service returns a structured error identifying the file is too large.
3. **Given** a file that appears to be audio but whose stream is corrupt or undecodable, **When** submitted, **Then** the service returns a structured error identifying the corrupt audio.
4. **Given** an authenticated user who has already made 10 normalization requests within the current minute, **When** they submit an 11th request, **Then** the service returns a structured rate-limit error without processing the file.

---

### User Story 3 - Verify Service Health Including Conversion Tool Availability (Priority: P3)

An operator or monitoring system checks whether the audio normalization service and its required tools are fully operational — including verifying that the audio conversion tool is installed and functional inside the container.

**Why this priority**: Operational health visibility ensures the system is ready before it processes real field data. A health check that verifies the conversion tool prevents silent failures where the endpoint exists but conversion would always fail.

**Independent Test**: Can be tested by calling the health endpoint and verifying the response includes an explicit conversion tool status field that reflects real availability.

**Acceptance Scenarios**:

1. **Given** the service is running with the conversion tool installed, **When** the health endpoint is called, **Then** the response includes conversion tool status as "available" with the detected version.
2. **Given** the conversion tool is missing from the container, **When** the health endpoint is called, **Then** the response indicates the tool is unavailable and returns a degraded/unhealthy status.

---

### Edge Cases

- What happens when the audio file contains only silence? → Accept and normalize (silence is valid audio for transcription).
- What happens when the uploaded file has an audio MIME type but is actually binary garbage? → Validate that the conversion tool can decode the stream; reject with a structured error if it cannot.
- What happens if the conversion tool exits with an error mid-conversion? → Clean up the temporary file and return a structured conversion failure error.
- What happens if the request has no file attached at all? → Return a structured error indicating the audio field is required.
- What happens when multiple simultaneous large files are uploaded? → Each is processed independently with its own temp file lifecycle; no shared state between requests.
- What happens if conversion exceeds 30 seconds? → Terminate the conversion process, clean up the temporary file, and return a structured timeout error.
- What happens when a highly compressed file (e.g., a long low-bitrate mp3 under 25MB) produces a very large WAV output? → Accept the input per the 25MB limit; conversion proceeds normally. No additional duration or output size cap applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The service MUST expose an endpoint that accepts multipart audio file uploads from authenticated users.
- **FR-002**: The service MUST reject files whose MIME type is not an audio type with a structured error response before any processing occurs.
- **FR-003**: The service MUST reject files larger than 25MB before attempting any processing, returning a structured error.
- **FR-004**: The service MUST validate that the submitted file contains a decodable audio stream before conversion begins, rejecting corrupt audio with a structured error.
- **FR-005**: The service MUST convert accepted audio to 16kHz, mono, WAV format and return the normalized file to the caller with `Content-Type: audio/wav` and `Content-Disposition: attachment; filename="normalized.wav"`.
- **FR-006**: The service MUST use temporary file storage during processing and guarantee cleanup regardless of success or failure outcome.
- **FR-007**: Audio conversion MUST NOT block the server's event loop — it MUST run asynchronously.
- **FR-008**: The service MUST return structured error responses distinguishing between: file too large, unsupported format, corrupt audio, conversion failure, conversion timeout, and rate limit exceeded.
- **FR-009**: The normalize endpoint MUST require a valid JWT to access.
- **FR-010**: The service MUST provide a health check that verifies the audio conversion tool is installed and executable.
- **FR-011**: The audio conversion tool MUST be available inside the container environment.
- **FR-012**: The normalize endpoint MUST enforce a rate limit of 10 requests per minute per authenticated user.
- **FR-013**: The conversion subprocess MUST be terminated and the request failed after 30 seconds if conversion has not completed.
- **FR-014**: The service MUST emit a structured log entry for every normalization request, recording: input MIME type, input file size, conversion duration (on success), output file size (on success), and error details (on failure).

### Key Entities

- **Audio Upload**: A multipart form field carrying the raw audio binary with its declared MIME type; constrained to ≤ 25MB.
- **Normalized Audio**: A 16kHz mono WAV binary blob returned as the response body with `Content-Type: audio/wav`; suitable for direct submission to the transcription API.
- **Conversion Error**: A structured JSON error object with an error code, human-readable detail, and optionally tool diagnostic output.
- **Conversion Tool Health Status**: A sub-object in the health response indicating availability and version of the installed conversion tool.
- **Normalization Log Entry**: A structured record per request containing input metadata, conversion outcome, duration, and output metadata.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Authenticated users can submit any common audio format and receive a valid 16kHz mono WAV file within 10 seconds for recordings up to 2 minutes long.
- **SC-002**: 100% of invalid inputs (wrong MIME type, oversized, corrupt stream) are rejected before conversion begins, with no unnecessary resource usage.
- **SC-003**: Temporary files are cleaned up in 100% of cases — both success and failure paths — leaving no orphaned files on disk.
- **SC-004**: The health check correctly reflects conversion tool availability with zero false-positives.
- **SC-005**: Concurrent normalization requests are handled without cross-request interference or data leakage between requests.
- **SC-006**: All error responses include sufficient structured detail for clients to display a localized, actionable message to the field worker.
- **SC-007**: No single normalization request occupies server resources for longer than 30 seconds; runaway conversions are terminated automatically.
- **SC-008**: Abusive upload patterns (> 10 requests/minute per user) are rejected at the gateway level before consuming conversion resources.
- **SC-009**: Every normalization request — success or failure — produces a structured log entry enabling operators to diagnose issues without reproducing them.

## Assumptions

- The upstream caller always sends a `Content-Type` header with the MIME type of the uploaded audio.
- The normalized WAV is returned as the response body rather than stored to a file system or object store — storage is handled by the calling service.
- JWT validation reuses the existing auth middleware introduced in Module 3; no new auth mechanism is needed.
- The 25MB limit aligns with the downstream transcription service's documented file size limit, making this validation both a safety gate and a pre-transcription contract check.
- "Supported audio format" means any format the conversion tool can decode; no explicit allowlist of MIME types beyond the audio category is maintained.
- The health check for the conversion tool runs a lightweight probe (e.g., querying the tool's version) rather than a full end-to-end conversion.
- No explicit recording duration limit is enforced beyond what the 25MB file size cap implicitly constrains. At 16kHz mono, this covers approximately 90+ minutes of highly compressed audio — sufficient for all realistic field expense recordings.
- Rate limiting state is tracked in-process (not distributed); horizontal scaling would require an external store, which is out of scope for this module.

## Dependencies

- Module 2 (Backend Foundation): FastAPI app structure, Docker container, layered architecture
- Module 3 (PIN Authentication): JWT middleware for endpoint protection
