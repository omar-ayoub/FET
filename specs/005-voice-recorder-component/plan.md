# Implementation Plan: Voice Recorder Component

**Branch**: `005-voice-recorder-component` | **Date**: 2026-03-26 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/005-voice-recorder-component/spec.md`

## Summary

Implement a hold-to-record voice capture component at the `/record` route with cross-browser MIME type detection, audio playback, re-record capability, and full offline operation. The component writes audio blobs and MIME types to the existing Dexie.js `LocalExpense` table. Uses Pointer Events for the hold interaction, MediaRecorder API for capture, and progressive enhancement for haptic feedback.

## Technical Context

**Language/Version**: TypeScript (strict mode), React 18+, Vite 6.x+
**Primary Dependencies**: React 18, react-i18next, Dexie.js v4.x, react-router-dom
**Storage**: IndexedDB via Dexie.js (existing `LocalExpense` table — `audio_blob`, `audio_mime_type` fields)
**Testing**: Vitest (unit tests for hooks/utilities), Playwright (E2E for recording flow)
**Target Platform**: Chrome Android, Safari iOS 16.4+, Firefox Android (PWA)
**Project Type**: Frontend PWA (React SPA)
**Performance Goals**: Recording starts within 300ms of hold threshold; playback begins within 1 second of tap
**Constraints**: Fully offline, no network requests. Audio blobs ≤10 MB. 5-minute max recording.
**Scale/Scope**: Single component + 1 hook + 1 utility + i18n keys. ~4 new/modified files.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Offline-First (NON-NEGOTIABLE) | ✅ Pass | All recording, playback, and storage is local. No network requests. |
| IV. Bilingual Arabic/English UX | ✅ Pass | All UI text uses i18n. 14 new keys in both `ar.json` and `en.json`. Western numerals enforced. |
| V. Audio Format Safety (NON-NEGOTIABLE) | ✅ Pass | MIME detection via `isTypeSupported()` in mandated priority order. MIME type stored alongside blob. |
| VIII. Strict Tech Stack | ✅ Pass | React 18 functional component, hooks, TypeScript strict, Tailwind CSS, Dexie.js v4.x. No substitutions. |

**Post-Phase 1 re-check**: All gates still pass. No new entities or backend changes introduced. Data model uses existing Spec 004 schema without modification.

## Project Structure

### Documentation (this feature)

```text
specs/005-voice-recorder-component/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Phase 0: Technology decisions
├── data-model.md        # Phase 1: Data model (existing entity usage)
├── quickstart.md        # Phase 1: Developer setup guide
├── contracts/
│   └── voice-recorder-component.md  # Phase 1: Component & i18n contract
├── checklists/
│   └── requirements.md  # Specification quality checklist
└── tasks.md             # Phase 2: Implementation tasks (via /speckit.tasks)
```

### Source Code (repository root)

```text
src/
├── hooks/
│   └── useVoiceRecorder.ts       # NEW: Core recording logic hook
├── pages/
│   └── RecordPage.tsx            # MODIFIED: Replace placeholder with VoiceRecorder
├── components/
│   └── AudioPlayback.tsx         # NEW: Play/pause control with elapsed time
├── utils/
│   └── mimeDetection.ts          # NEW: detectBestMimeType() utility
└── i18n/
    └── locales/
        ├── en.json               # MODIFIED: Add recorder.* keys
        └── ar.json               # MODIFIED: Add recorder.* keys
```

**Structure Decision**: Frontend-only feature. All new code lives in the existing `src/` directory following the established pattern (hooks in `hooks/`, shared components in `components/`, page components in `pages/`). A new `utils/` directory is created for the MIME detection utility (first utility in the project).

## Implementation Phases

### Phase 1: MIME Detection Utility + i18n Keys

**Files**: `src/utils/mimeDetection.ts`, `src/i18n/locales/en.json`, `src/i18n/locales/ar.json`

1. Create `detectBestMimeType()` — probes `MediaRecorder.isTypeSupported()` in priority order, returns resolved MIME string.
2. Create `isMediaRecorderSupported()` — returns boolean for feature detection guard.
3. Add all 14 `recorder.*` i18n keys to both locale files per the contract.

### Phase 2: useVoiceRecorder Hook

**Files**: `src/hooks/useVoiceRecorder.ts`

Core hook implementing the `idle → recording → review` state machine:
1. Permission management — `getUserMedia` on first record attempt, stream reuse, cleanup on unmount.
2. MIME detection — call `detectBestMimeType()` on mount, cache result.
3. Pointer event handlers — 300ms hold guard, `setPointerCapture`, start/stop logic.
4. MediaRecorder lifecycle — create on start, listen for `dataavailable`/`stop`/`error`, save blob on stop.
5. Duration timer — `setInterval` counter (not `timeslice`), auto-stop at 5 minutes.
6. Interruption handling — `visibilitychange`/`pagehide` listeners, proactive `stop()`, 1-second minimum check.
7. Playback — `Audio` element creation from blob URL, play/pause toggle, elapsed time tracking.
8. Haptic feedback — `navigator.vibrate()` with feature guard on start/stop.
9. Dexie integration — `createExpense`/`updateExpense` for audio blob persistence.

### Phase 3: AudioPlayback Component

**Files**: `src/components/AudioPlayback.tsx`

Simple play/pause UI component:
1. Play/pause toggle button (≥44×44px).
2. Elapsed time display (MM:SS format with Western numerals).
3. Accepts `audioBlob`, `audioMimeType`, `isPlaying`, `onToggle` props.

### Phase 4: RecordPage Integration

**Files**: `src/pages/RecordPage.tsx`

Replace placeholder with full VoiceRecorder UI:
1. Read `expense` query param from URL.
2. Create/load draft LocalExpense on mount.
3. Wire `useVoiceRecorder` hook.
4. Render state-dependent UI: idle (large record button), recording (pulse + timer), review (playback + re-record).
5. Error/permission states with bilingual messages.
6. Responsive layout (portrait/landscape) using Tailwind logical properties.
7. `touch-action: none` on record button.

### Phase 5: Tests

**Files**: `src/hooks/__tests__/useVoiceRecorder.test.ts`, `src/utils/__tests__/mimeDetection.test.ts`

1. Unit tests for `detectBestMimeType()` with mocked `isTypeSupported`.
2. Unit tests for `useVoiceRecorder` state transitions with mocked MediaRecorder.
3. Permission error handling tests.
4. Duration timer and auto-stop tests.
5. 1-second minimum discard logic test.

## Complexity Tracking

No constitution violations. No complexity justifications needed.
