# Feature Specification: Voice Recorder Component

**Feature Branch**: `005-voice-recorder-component`
**Created**: 2026-03-26
**Status**: Draft
**Input**: User description: "Voice Recorder Component — hold-to-record voice capture with cross-browser audio format handling"

## Clarifications

### Session 2026-03-26

- Q: Where does the VoiceRecorder live in the app navigation? → A: Standalone `/record` route page, receiving an optional expense identifier to attach audio to an existing draft or create a new one.
- Q: Should the system show a confirmation dialog before discarding a recording on re-record? → A: No confirmation dialog — immediate reset for field speed.
- Q: What is the minimum useful recording duration; should partial audio below 1 second be saved? → A: Discard recordings under 1 second; show "recording interrupted" message instead.
- Q: When is the LocalExpense record created relative to recording? → A: Create a draft LocalExpense before recording starts, so audio attaches to an already-persisted entity.
- Q: Does the playback component need seek/scrub capability? → A: Simple play/pause only with elapsed time display; no seek bar needed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record Voice Expense (Priority: P1)

A field worker navigates to the `/record` route (either from the bottom nav or from an existing draft expense). They hold the record button to capture a voice description of an expense. While holding, they see a visual recording indicator with a live duration timer. When they release, recording stops and the audio is saved locally to a draft LocalExpense record that was created when the recording screen loaded.

**Why this priority**: Core functionality — without recording, the entire voice-ops workflow has no input. This is the fundamental interaction that enables hands-free expense capture in the field.

**Independent Test**: Can be fully tested by navigating to `/record`, pressing and holding the record button, speaking, releasing, and verifying an audio blob is stored in the local database with the correct MIME type against a draft LocalExpense record.

**Acceptance Scenarios**:

1. **Given** a user navigates to the `/record` route without an expense identifier, **When** the screen loads, **Then** a new draft LocalExpense record is created and the recording UI is ready.
2. **Given** a user navigates to `/record` with an existing expense identifier, **When** the screen loads, **Then** the existing draft LocalExpense is loaded and the recording UI is ready (showing any previous recording if present).
3. **Given** a user on the voice recording screen with microphone permission granted, **When** they press and hold the record button, **Then** recording begins immediately, a visual indicator (pulsing animation) appears, and a duration timer starts counting up in seconds.
4. **Given** a user is actively recording, **When** they release the record button, **Then** recording stops, the audio blob and its detected MIME type are stored to the LocalExpense record, and the UI transitions to a playback/review state.
5. **Given** the user's browser supports WebM/Opus, **When** recording starts, **Then** the system uses `audio/webm;codecs=opus` as the recording format.
6. **Given** the user is on Safari/iOS where WebM is unsupported, **When** recording starts, **Then** the system falls back to `audio/mp4` and stores that MIME type.

---

### User Story 2 - Review and Re-record (Priority: P2)

After recording, the user can play back their audio using a simple play/pause control with elapsed time to verify it captured correctly. If unsatisfied, they can immediately re-record to overwrite the previous recording with no confirmation dialog.

**Why this priority**: Users in noisy field environments need confidence their recording is usable before proceeding. Re-record prevents wasted workflow steps.

**Independent Test**: Can be tested by completing a recording, pressing play to hear it back, then pressing re-record to replace it with a new recording.

**Acceptance Scenarios**:

1. **Given** a recording has been captured, **When** the user taps the play button, **Then** the audio plays back through the device speaker with an elapsed time display and a play/pause toggle.
2. **Given** a recording has been captured, **When** the user taps re-record, **Then** the previous recording is immediately discarded (no confirmation dialog), the UI returns to the ready-to-record state, and the user can hold to record again.
3. **Given** the user re-records, **When** the new recording completes, **Then** the new audio blob and MIME type overwrite the previous values in the LocalExpense record.

---

### User Story 3 - Microphone Permission Handling (Priority: P2)

When the user first attempts to record, the system requests microphone permission. If denied, the user sees a clear, bilingual error message explaining how to grant permission.

**Why this priority**: Without microphone access, recording is impossible. Clear error messaging in both Arabic and English prevents user confusion and reduces support burden.

**Independent Test**: Can be tested by denying microphone permission in browser settings and verifying the appropriate error message appears in the user's selected language.

**Acceptance Scenarios**:

1. **Given** the user has not yet granted microphone permission, **When** they attempt to record, **Then** the browser's permission prompt appears.
2. **Given** the user denies microphone permission, **When** they try to record, **Then** a user-friendly error message appears in their selected language (Arabic or English) explaining that microphone access is required and how to enable it in device settings.
3. **Given** microphone permission was previously denied, **When** the user returns to the recording screen, **Then** the record button is visible but shows a permission-required state, and tapping it displays the guidance message rather than silently failing.

---

### User Story 4 - Interruption Recovery (Priority: P3)

If recording is interrupted by an external event (incoming phone call, app backgrounding, or audio session conflict on iOS), the system handles the interruption gracefully. If the captured audio is less than 1 second, it is discarded as unusable; otherwise the partial recording is saved.

**Why this priority**: Field workers receive calls frequently. Graceful interruption handling prevents data loss and user frustration.

**Independent Test**: Can be tested by starting a recording and simulating an interruption (e.g., switching apps), then verifying the partial recording is either saved (if ≥1 second) or the user is informed (if <1 second).

**Acceptance Scenarios**:

1. **Given** the user is actively recording for more than 1 second, **When** recording is interrupted by an external event, **Then** the system saves the partial audio captured up to that point and transitions to the review state.
2. **Given** the user is actively recording for less than 1 second, **When** recording is interrupted, **Then** the partial audio is discarded and the user sees a bilingual "recording interrupted" message with the option to try again.
3. **Given** the user is actively recording, **When** the recording system fires an error event, **Then** the system displays a bilingual error message and returns to the ready-to-record state.
4. **Given** the user is on iOS Safari, **When** an audio session conflict occurs, **Then** the system handles the interruption without crashing and informs the user to try again.

---

### Edge Cases

- What happens when the recording capability is not supported by the browser? → Display a clear message that the browser does not support voice recording, suggesting an upgrade.
- What happens when the user records for an excessively long duration? → Auto-stop recording at 5 minutes with a notification, to keep blob sizes manageable within the 10MB storage limit.
- What happens when device storage is critically low? → Surface the storage error as a user-friendly message about freeing device space.
- What happens when the user accidentally taps (not holds) the record button? → Require a minimum hold duration of 300ms before recording starts, to prevent accidental micro-recordings.
- What happens in landscape orientation? → The recording UI adapts its layout to remain usable in both portrait and landscape orientations.
- What happens when recording is interrupted and captured audio is less than 1 second? → Discard the unusable audio and show an interruption message rather than saving noise.
- What happens when the user navigates to `/record` without an expense identifier? → A new draft LocalExpense is created automatically when the screen loads.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a hold-to-record interaction where pressing and holding the record button initiates audio recording and releasing stops it.
- **FR-002**: System MUST detect the best supported audio format in priority order: `audio/webm;codecs=opus`, `audio/mp4`, `audio/ogg;codecs=opus`, and fall back to the browser's default if none are explicitly supported.
- **FR-003**: System MUST display a visual recording indicator (pulsing animation) and a live duration timer (in seconds) while recording is active.
- **FR-004**: System MUST store the captured audio blob and its format identifier to the LocalExpense record in the local database.
- **FR-005**: System MUST provide a simple play/pause audio playback control with elapsed time display that allows the user to listen to their recording before proceeding. No seek/scrub bar is required.
- **FR-006**: System MUST allow the user to re-record with immediate reset (no confirmation dialog), fully replacing the previous audio blob and format identifier.
- **FR-007**: System MUST request microphone permission on first recording attempt and display bilingual (Arabic/English) error messages if permission is denied.
- **FR-008**: System MUST gracefully handle recording interruptions (phone calls, app backgrounding, iOS audio session conflicts) by saving partial audio (if ≥1 second) or discarding and informing the user (if <1 second).
- **FR-009**: System MUST enforce a minimum hold duration of 300ms before starting recording to prevent accidental micro-recordings.
- **FR-010**: System MUST auto-stop recording at 5 minutes maximum duration and notify the user.
- **FR-011**: System MUST render the record button at a minimum 44×44px tap target, optimized for thumb interaction on mobile.
- **FR-012**: System MUST trigger haptic feedback (vibration) on recording start and stop, where the device supports it.
- **FR-013**: System MUST work in both portrait and landscape orientations with an adaptive layout.
- **FR-014**: System MUST display all UI text using the i18n system — no hardcoded strings.
- **FR-015**: System MUST function entirely offline — no network requests required for recording, playback, or storage.
- **FR-016**: System MUST display a clear unsupported-browser message if the recording capability is not available.
- **FR-017**: System MUST host the VoiceRecorder as a standalone page at the `/record` route, accepting an optional expense identifier parameter to attach audio to an existing draft LocalExpense.
- **FR-018**: System MUST create a new draft LocalExpense record when the `/record` route is loaded without an expense identifier, ensuring a persisted entity exists before recording begins.

### Key Entities

- **Audio Recording**: A captured voice memo associated with a LocalExpense. Characterized by its binary audio data, format identifier indicating the codec used, and duration of the recording. Recordings under 1 second are considered unusable and discarded.
- **LocalExpense** (existing, from Spec 004): The parent expense record. A draft record is created or loaded before recording begins. Voice recording populates the audio data and format fields.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can complete a voice recording (hold, speak, release) and hear it played back within 10 seconds of the total interaction.
- **SC-002**: Voice recording works on the three major mobile browsers (Chrome Android, Safari iOS, Firefox Android) without user intervention to select format.
- **SC-003**: 95% of recording attempts by users with granted microphone permission result in a successfully stored audio blob.
- **SC-004**: Users who are denied microphone permission see a helpful error message within 1 second of attempting to record.
- **SC-005**: Recording interruptions (phone call, app switch) result in either a saved partial recording (≥1 second) or a clear user notification (<1 second) — never a silent failure or crash.
- **SC-006**: The record button and recording UI are fully usable with one-handed thumb operation on devices 4.7" and larger.

## Assumptions

- The LocalExpense local database schema (Spec 004) is implemented and available, with audio data and format fields.
- The user is already authenticated (Spec 003) and has an active session with an employee identifier available from the auth context.
- The base layout shell (Spec 001) is available for consistent page framing.
- The i18n infrastructure (Spec 001) is set up with Arabic and English language support.
- Maximum audio recording size of 10MB aligns with the LocalExpense storage limit from Spec 004.
- The 5-minute auto-stop threshold is sufficient for typical field expense descriptions (usually 15–60 seconds).
- The `/record` route defined in Spec 001 is available as a placeholder to be replaced by this feature.

## Dependencies

- **Spec 001** (Frontend PWA Shell): Base layout, i18n infrastructure, routing (`/record` route).
- **Spec 004** (Dexie Offline Store): LocalExpense table with audio data and format fields, database instance, draft status support.

## Out of Scope

- Server-side audio processing or transcription (future module).
- Audio compression or format conversion on-device.
- Multi-clip recording (only one recording per expense).
- Noise reduction or audio enhancement filters.
- Waveform visualization during recording (simple timer and pulse indicator are sufficient).
- Seek/scrub playback controls (simple play/pause is sufficient for short recordings).
