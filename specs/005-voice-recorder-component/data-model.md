# Data Model: Voice Recorder Component

**Feature**: 005-voice-recorder-component | **Date**: 2026-03-26

## Overview

This feature introduces no new database tables or entities. It writes to the existing `LocalExpense` table (Spec 004) via the `audio_blob` and `audio_mime_type` fields. The data model section documents the specific field usage, constraints, and the recording state machine managed in component state (not persisted).

## Existing Entity Usage

### LocalExpense (from Spec 004 — no schema changes)

The VoiceRecorder writes to two existing fields:

| Field | Type | Usage by Voice Recorder |
|-------|------|------------------------|
| `audio_blob` | `Blob \| null` | Raw audio data from MediaRecorder. Written on recording stop (if ≥1 second). Overwritten on re-record. Max ~5 MB for 5-minute recording. |
| `audio_mime_type` | `string \| null` | Resolved MIME type from `MediaRecorder.isTypeSupported()` detection. One of: `audio/webm;codecs=opus`, `audio/mp4`, `audio/ogg;codecs=opus`, or browser default. |

**Write operations**:
1. `createExpense({})` — Creates a draft LocalExpense with null audio fields when `/record` route loads without an expense ID.
2. `updateExpense(deviceUuid, { audio_blob, audio_mime_type })` — Writes audio data after successful recording stop.
3. `updateExpense(deviceUuid, { audio_blob: null, audio_mime_type: null })` — Clears audio on re-record start (before new recording begins).

**Read operations**:
1. `getExpense(deviceUuid)` — Loads existing expense when `/record` route receives an expense ID parameter.

## Component State Machine (In-Memory Only)

The recording UI maintains an internal state machine that is **not persisted** to the database. It exists only in React component state.

```
                    ┌──────────────┐
                    │     idle     │ (initial / after re-record)
                    └──────┬───────┘
                           │ pointerdown held ≥300ms
                           ▼
                    ┌──────────────┐
                    │  recording   │ (timer running, pulse visible)
                    └──────┬───────┘
                           │ pointerup / auto-stop / interruption
                           ▼
                    ┌──────────────┐
          ┌────────│   review     │ (playback available)
          │        └──────────────┘
          │ re-record
          ▼
    ┌──────────────┐
    │     idle     │
    └──────────────┘
```

**States**:

| State | Description | UI |
|-------|-------------|-----|
| `idle` | Ready to record. No audio captured (or cleared after re-record). | Large record button visible. |
| `recording` | MediaRecorder active. Timer counting. | Pulsing indicator, duration timer, record button in "active" state. |
| `review` | Audio blob saved. Playback available. | Play/pause button, duration display, re-record button. |

**Additional sub-states** (orthogonal):

| Sub-state | Description |
|-----------|-------------|
| `permission: 'prompt' \| 'granted' \| 'denied'` | Microphone permission status. Checked on mount, updated after getUserMedia. |
| `playing: boolean` | Whether audio playback is active (only relevant in `review` state). |
| `error: string \| null` | Current error message key (i18n). Cleared on next action. |

## Audio Size Estimates

| Format | Bitrate | 1 min | 5 min (max) |
|--------|---------|-------|-------------|
| `audio/webm;codecs=opus` | ~32 kbps | ~240 KB | ~1.2 MB |
| `audio/mp4` (AAC-LC) | ~128 kbps | ~960 KB | ~4.8 MB |
| `audio/ogg;codecs=opus` | ~32 kbps | ~240 KB | ~1.2 MB |

All within the 10 MB `audio_blob` limit from Spec 004.
