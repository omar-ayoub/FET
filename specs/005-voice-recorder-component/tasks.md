# Tasks: Voice Recorder Component

**Input**: Design documents from `/specs/005-voice-recorder-component/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/voice-recorder-component.md

**Tests**: Included — plan.md Phase 5 explicitly defines unit tests for hooks and utilities.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Exact file paths included in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create new directories and files, add i18n keys, and implement the MIME detection utility that all stories depend on.

- [ ] T001 Create `src/utils/` directory and implement `detectBestMimeType()` and `isMediaRecorderSupported()` in `src/utils/mimeDetection.ts` — probe `MediaRecorder.isTypeSupported()` in priority order: `audio/webm;codecs=opus` → `audio/mp4` → `audio/ogg;codecs=opus` → `''` (browser default); read resolved type from `mediaRecorder.mimeType` when empty string fallback is used
- [ ] T002 [P] Add all 14 `recorder.*` i18n keys to `src/i18n/locales/en.json` per the contract (recorder.hold_to_record, recorder.recording, recorder.release_to_stop, recorder.play, recorder.pause, recorder.re_record, recorder.duration_format, recorder.max_duration_reached, recorder.interrupted, recorder.error.permission_denied, recorder.error.no_microphone, recorder.error.mic_in_use, recorder.error.unsupported, recorder.error.storage_full)
- [ ] T003 [P] Add all 14 `recorder.*` i18n keys to `src/i18n/locales/ar.json` per the contract with Arabic translations

**Checkpoint**: Utility and i18n infrastructure ready — all user stories can now reference MIME detection and translated strings.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the core `useVoiceRecorder` hook that ALL user stories depend on. This is the single most complex piece — it implements the `idle → recording → review` state machine.

**⚠️ CRITICAL**: No user story UI work can begin until this phase is complete.

- [ ] T004 Implement the `useVoiceRecorder` hook skeleton in `src/hooks/useVoiceRecorder.ts` — define the `UseVoiceRecorderOptions` and `UseVoiceRecorderReturn` interfaces per the contract; implement the state machine (`idle`, `recording`, `review`) using `useState`; export the hook with stub implementations for all actions
- [ ] T005 Implement microphone permission management in `src/hooks/useVoiceRecorder.ts` — add `requestPermission()` that calls `navigator.mediaDevices.getUserMedia({ audio: true })`; handle `NotAllowedError` → `recorder.error.permission_denied`, `NotFoundError` → `recorder.error.no_microphone`, `NotReadableError`/`AbortError` → `recorder.error.mic_in_use`; persist `MediaStream` in ref for reuse; add permission pre-check via `navigator.permissions.query({ name: 'microphone' })` with Safari fallback (assume `'prompt'`)
- [ ] T006 Implement Pointer Event handlers for hold-to-record in `src/hooks/useVoiceRecorder.ts` — return `onPointerDown`, `onPointerUp`, `onPointerCancel` handler functions; on `pointerdown`: call `setPointerCapture(event.pointerId)` and start 300ms hold timer via `setTimeout`; on `pointerup`/`pointercancel` before 300ms: clear timer, do not start recording; on hold timer fire: call `startRecording()`; on `pointerup` during recording: call `stopRecording()`
- [ ] T007 Implement MediaRecorder lifecycle in `src/hooks/useVoiceRecorder.ts` — in `startRecording()`: create `new MediaRecorder(stream, { mimeType })` using cached MIME type from `detectBestMimeType()`; listen for `dataavailable` (collect chunks), `stop` (assemble blob, check duration ≥1s), `error` (set error state with `recorder.error.unsupported`); trigger haptic feedback `navigator.vibrate(50)` on start; start duration timer with `setInterval` (1s increments, not `timeslice`)
- [ ] T008 Implement recording stop, auto-stop, and Dexie persistence in `src/hooks/useVoiceRecorder.ts` — in `stopRecording()`: call `mediaRecorder.stop()`, trigger haptic `navigator.vibrate([50,50,50])`; in `onstop` handler: assemble blob from chunks, if duration <1s discard and set error `recorder.interrupted`, if ≥1s save via Dexie `db.expenses.update(expenseDeviceUuid, { audio_blob, audio_mime_type })`; implement auto-stop at 300 seconds (5 min) with `recorder.max_duration_reached` message; handle Safari `mimeType` empty-string quirk by falling back to `blob.type` or `audio/mp4`
- [ ] T009 Implement interruption handling in `src/hooks/useVoiceRecorder.ts` — add `visibilitychange` and `pagehide` event listeners; when `document.hidden === true` and recording is active: proactively call `mediaRecorder.stop()` to flush buffered audio; in the stop handler, apply the ≥1s check (save partial or discard with `recorder.interrupted` message); clean up event listeners on unmount
- [ ] T010 Implement audio playback in `src/hooks/useVoiceRecorder.ts` — create `Audio` element from blob URL (`URL.createObjectURL(blob)`); implement `togglePlayback()` that plays/pauses; track `isPlaying` state and `playbackProgress` (elapsed time in seconds via `timeupdate` event); reset playback state on `ended` event; revoke blob URL on unmount or re-record
- [ ] T011 Implement cleanup in `src/hooks/useVoiceRecorder.ts` — on unmount: stop all `MediaStream` tracks (`stream.getTracks().forEach(t => t.stop())`), clear all timers (`clearInterval`, `clearTimeout`), revoke any blob URLs, remove `visibilitychange`/`pagehide` listeners

**Checkpoint**: The `useVoiceRecorder` hook is complete with full recording lifecycle, permission handling, playback, interruption recovery, and Dexie persistence. All user story UI phases can now proceed.

---

## Phase 3: User Story 1 — Record Voice Expense (Priority: P1) 🎯 MVP

**Goal**: A field worker can hold the record button to capture voice audio, which is saved to a draft LocalExpense in IndexedDB.

**Independent Test**: Navigate to `/record`, press and hold the record button, speak, release, and verify an audio blob is stored in the local database with the correct MIME type.

### Implementation for User Story 1

- [ ] T012 [US1] Replace placeholder content in `src/pages/RecordPage.tsx` — read `expense` query param from URL via `useSearchParams()`; on mount: if `expense` param exists, load existing `LocalExpense` via `db.expenses.get(expense)`; if no param, create a new draft via `db.expenses.add(...)` using `employeeId` from AuthContext; store the `deviceUuid` in state for passing to `useVoiceRecorder`
- [ ] T013 [US1] Wire `useVoiceRecorder` hook in `src/pages/RecordPage.tsx` — call `useVoiceRecorder({ expenseDeviceUuid })` and destructure all returned state and actions
- [ ] T014 [US1] Implement the `idle` state UI in `src/pages/RecordPage.tsx` — render a large circular record button (minimum 44×44px, recommend 80×80px) centered on screen; apply `touch-action: none` (Tailwind `touch-none`) on the button; attach `onPointerDown`, `onPointerUp`, `onPointerCancel` from the hook; display `t('recorder.hold_to_record')` instruction text; use Tailwind logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`) for all directional spacing
- [ ] T015 [US1] Implement the `recording` state UI in `src/pages/RecordPage.tsx` — show a pulsing animation on the record button (CSS `animate-pulse` or custom keyframe); display live duration timer formatted as MM:SS with Western numerals (use `numberingSystem: 'latn'`); show `t('recorder.recording')` and `t('recorder.release_to_stop')` text; ensure layout adapts to both portrait and landscape orientations via Tailwind responsive utilities
- [ ] T016 [US1] Implement the unsupported browser state in `src/pages/RecordPage.tsx` — if `isMediaRecorderSupported()` returns false, display `t('recorder.error.unsupported')` message instead of the record button; style with appropriate warning icon/color

**Checkpoint**: User Story 1 is complete — users can navigate to `/record`, hold to record, see the pulsing indicator and timer, release to save, and audio is persisted to IndexedDB. This is the MVP.

---

## Phase 4: User Story 2 — Review and Re-record (Priority: P2)

**Goal**: After recording, users can play back their audio and re-record to replace it without confirmation dialog.

**Independent Test**: Complete a recording, press play to hear it back, then press re-record to replace it with a new recording.

### Implementation for User Story 2

- [ ] T017 [P] [US2] Create the `AudioPlayback` component in `src/components/AudioPlayback.tsx` — accept props: `audioBlob: Blob`, `audioMimeType: string`, `isPlaying: boolean`, `elapsed: number`, `onToggle: () => void`; render a play/pause toggle button (≥44×44px tap target); display elapsed time as MM:SS with Western numerals; use `t('recorder.play')` and `t('recorder.pause')` for accessible labels; use Tailwind logical properties for all spacing
- [ ] T018 [US2] Implement the `review` state UI in `src/pages/RecordPage.tsx` — render `AudioPlayback` component with props from `useVoiceRecorder`; add a re-record button (≥44×44px) that calls `reRecord()` from the hook; display total recording duration; no confirmation dialog on re-record (immediate reset per spec); ensure layout works in portrait and landscape

**Checkpoint**: User Stories 1 and 2 are complete — users can record, play back, and re-record. Full capture-review-redo cycle works.

---

## Phase 5: User Story 3 — Microphone Permission Handling (Priority: P2)

**Goal**: Clear bilingual error messages when microphone permission is denied, guiding users to enable it.

**Independent Test**: Deny microphone permission in browser settings and verify the appropriate error message appears in the user's selected language.

### Implementation for User Story 3

- [ ] T019 [US3] Implement the permission-denied state UI in `src/pages/RecordPage.tsx` — when `permission === 'denied'`, show the record button in a disabled/dimmed visual state; on tap, display `t('recorder.error.permission_denied')` message explaining how to enable microphone in device settings; style the error message prominently with appropriate icon
- [ ] T020 [US3] Implement the permission-prompt state UI in `src/pages/RecordPage.tsx` — when `permission === 'prompt'`, show the record button normally; on first hold, the browser permission dialog appears (handled by the hook's `getUserMedia` call); handle the transition from prompt → granted or prompt → denied smoothly
- [ ] T021 [US3] Implement error display for all microphone error types in `src/pages/RecordPage.tsx` — display `error` state from the hook as a bilingual toast/banner; handle `recorder.error.no_microphone`, `recorder.error.mic_in_use`, and generic errors; auto-dismiss errors on next user action (the hook clears error state on new actions)

**Checkpoint**: User Stories 1, 2, and 3 are complete — full recording lifecycle with clear permission guidance in both languages.

---

## Phase 6: User Story 4 — Interruption Recovery (Priority: P3)

**Goal**: Graceful handling of recording interruptions (phone calls, app backgrounding, iOS audio conflicts) — save partial audio if ≥1s, discard and inform if <1s.

**Independent Test**: Start a recording and simulate an interruption (switch apps), then verify the partial recording is saved (≥1s) or the user is informed (<1s).

### Implementation for User Story 4

- [ ] T022 [US4] Implement the interruption notification UI in `src/pages/RecordPage.tsx` — when the hook reports `recorder.interrupted` error after an interruption with <1s audio, display the bilingual message with an option to try again (return to idle state); when partial audio is saved (≥1s), transition to review state automatically so user can play back the partial recording
- [ ] T023 [US4] Implement the max-duration-reached notification in `src/pages/RecordPage.tsx` — when auto-stop fires at 5 minutes, display `t('recorder.max_duration_reached')` notification; transition to review state with the complete recording; style as an informational (not error) message
- [ ] T024 [US4] Implement storage error handling in `src/pages/RecordPage.tsx` — catch Dexie `QuotaExceededError` during `updateExpense` and display `t('recorder.error.storage_full')` message; ensure the recording blob is not lost (keep in memory for retry or user action)

**Checkpoint**: All 4 user stories are complete — full voice recording with interruption recovery, storage error handling, and max duration enforcement.

---

## Phase 7: Tests

**Purpose**: Unit tests for the MIME detection utility and the useVoiceRecorder hook.

- [ ] T025 [P] Create unit tests for `detectBestMimeType()` in `src/utils/__tests__/mimeDetection.test.ts` — test with mocked `MediaRecorder.isTypeSupported`: (1) returns `audio/webm;codecs=opus` when supported, (2) returns `audio/mp4` when webm unsupported but mp4 supported (Safari), (3) returns `audio/ogg;codecs=opus` as third fallback, (4) returns `''` when none supported; test `isMediaRecorderSupported()` returns false when `MediaRecorder` is undefined
- [ ] T026 [P] Create unit tests for `useVoiceRecorder` state transitions in `src/hooks/__tests__/useVoiceRecorder.test.ts` — test with mocked MediaRecorder, getUserMedia, and Dexie: (1) initial state is `idle` with `permission: 'prompt'`, (2) `startRecording` transitions to `recording`, (3) `stopRecording` with ≥1s transitions to `review` and saves blob, (4) `stopRecording` with <1s discards and sets error, (5) `reRecord` transitions from `review` to `idle` and clears audio fields
- [ ] T027 [P] Create unit tests for permission error handling in `src/hooks/__tests__/useVoiceRecorder.test.ts` — test: (1) `NotAllowedError` sets `permission: 'denied'` and error `recorder.error.permission_denied`, (2) `NotFoundError` sets error `recorder.error.no_microphone`, (3) `NotReadableError` sets error `recorder.error.mic_in_use`
- [ ] T028 [P] Create unit tests for duration timer and auto-stop in `src/hooks/__tests__/useVoiceRecorder.test.ts` — test: (1) duration increments every second during recording, (2) auto-stop fires at 300 seconds, (3) auto-stop sets `recorder.max_duration_reached` error and transitions to review, (4) timer is cleared on unmount

**Checkpoint**: All tests pass, covering MIME detection, state machine transitions, permission errors, and auto-stop.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final integration, edge cases, and validation.

- [ ] T029 Verify responsive layout in `src/pages/RecordPage.tsx` — test portrait and landscape orientations; ensure all buttons meet ≥44×44px tap target; verify iOS safe-area insets via `env(safe-area-inset-*)` are respected; check Tailwind logical properties are used consistently (no `pl-*`, `pr-*`, `ml-*`, `mr-*`)
- [ ] T030 Verify the `/record` route integration in `src/App.tsx` — confirm the existing route points to `RecordPage`; verify auth guard is active (route requires authentication); test navigation from BottomNav and from expense list with `?expense=<uuid>` parameter
- [ ] T031 Run `quickstart.md` manual testing checklist — execute all 8 manual test scenarios (Chrome Android MIME, Safari iOS MIME, permission denied, interruption, re-record, playback, landscape, tap prevention); document any issues found
- [ ] T032 [P] Verify all i18n keys render correctly in both Arabic (RTL) and English (LTR) — switch language via `pillars-lang` localStorage key; confirm no hardcoded strings; confirm Western numerals (no Arabic-Indic ٠-٩) in duration display; verify RTL layout mirrors correctly

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on T001 (mimeDetection.ts) — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Phase 2 completion (hook must be ready)
- **US2 (Phase 4)**: Depends on Phase 2 completion; independent of US1 UI but logically follows it (review state requires a recording to exist)
- **US3 (Phase 5)**: Depends on Phase 2 completion; independent of US1/US2
- **US4 (Phase 6)**: Depends on Phase 2 completion; independent of US1/US2/US3
- **Tests (Phase 7)**: Depends on Phase 2 (hook) and Phase 1 (utility) — can run in parallel with UI phases
- **Polish (Phase 8)**: Depends on all user stories being complete

### User Story Dependencies

- **US1 (P1)**: After Phase 2 — no dependencies on other stories
- **US2 (P2)**: After Phase 2 — depends on US1 only for the recording to play back (but the hook handles this internally)
- **US3 (P2)**: After Phase 2 — fully independent
- **US4 (P3)**: After Phase 2 — fully independent

### Within Each User Story

- RecordPage UI tasks within a story are sequential (each builds on prior state)
- AudioPlayback component (T017) is parallelizable — different file

### Parallel Opportunities

- **Phase 1**: T001, T002, T003 can all run in parallel (different files)
- **Phase 2**: T004 must be first; T005–T011 are sequential within the same file
- **Phase 3–6**: US3 and US4 can run in parallel with US1/US2 (different state conditions in same file, but logically independent)
- **Phase 7**: All test tasks (T025–T028) can run in parallel (different test files)
- **Phase 7 can run in parallel with Phases 3–6** (tests target hook/utility, not UI)

---

## Parallel Example: Phase 1 Setup

```bash
# All three tasks target different files — run in parallel:
Task T001: "Create mimeDetection.ts in src/utils/"
Task T002: "Add recorder.* keys to src/i18n/locales/en.json"
Task T003: "Add recorder.* keys to src/i18n/locales/ar.json"
```

## Parallel Example: Tests + UI

```bash
# Tests and UI phases can proceed simultaneously:
# Developer A: Phase 3 (US1 UI) — src/pages/RecordPage.tsx
# Developer B: Phase 7 (Tests) — src/utils/__tests__/ and src/hooks/__tests__/
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T003)
2. Complete Phase 2: Foundational hook (T004–T011)
3. Complete Phase 3: US1 Record UI (T012–T016)
4. **STOP and VALIDATE**: Hold to record, release, verify blob in IndexedDB
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → Hook is complete
2. Add US1 → Record works → **MVP!**
3. Add US2 → Playback and re-record works
4. Add US3 → Permission errors are clear
5. Add US4 → Interruptions handled gracefully
6. Add Tests → Confidence in edge cases
7. Polish → RTL verified, responsive checked

### Suggested MVP Scope

**Phase 1 + Phase 2 + Phase 3** (T001–T016) = 16 tasks. Delivers a fully functional hold-to-record experience with audio persistence.

---

## Notes

- All new code is frontend-only — no backend changes
- The `useVoiceRecorder` hook (Phase 2) is the heaviest phase — 8 tasks in a single file, must be sequential
- Dexie.js `LocalExpense` table already has `audio_blob` and `audio_mime_type` fields (Spec 004)
- The `/record` route already exists as a placeholder (Spec 001)
- No new dependencies to install — MediaRecorder, Pointer Events, and navigator.vibrate are all native browser APIs
