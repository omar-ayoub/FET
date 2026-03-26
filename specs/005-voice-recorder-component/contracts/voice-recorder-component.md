# Contract: Voice Recorder Component

**Feature**: 005-voice-recorder-component | **Date**: 2026-03-26

## Component Interface

### VoiceRecorder

The primary page component rendered at the `/record` route.

**Route**: `/record` and `/record?expense=<device_uuid>`

**Props**: None (reads route params internally).

**Behavior**:
- On mount without `expense` query param: creates a new draft `LocalExpense` via `createExpense({}, employeeId)`.
- On mount with `expense` query param: loads the existing `LocalExpense` via `getExpense(deviceUuid)`.
- Manages the `idle → recording → review` state machine internally.
- On unmount: stops any active `MediaStream` tracks, clears timers.

### useVoiceRecorder Hook

Encapsulates all recording logic, separated from UI for testability.

**Signature**:
```typescript
interface UseVoiceRecorderOptions {
  expenseDeviceUuid: string;
}

interface UseVoiceRecorderReturn {
  // State
  state: 'idle' | 'recording' | 'review';
  permission: 'prompt' | 'granted' | 'denied';
  duration: number; // seconds elapsed
  error: string | null; // i18n key or null
  audioBlob: Blob | null;
  audioMimeType: string | null;

  // Actions
  requestPermission: () => Promise<void>;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  reRecord: () => void;

  // Playback
  isPlaying: boolean;
  playbackProgress: number; // 0-1
  togglePlayback: () => void;
}

function useVoiceRecorder(options: UseVoiceRecorderOptions): UseVoiceRecorderReturn;
```

**Constraints**:
- `startRecording` acquires `MediaStream` on first call, reuses on subsequent calls.
- `stopRecording` saves audio to Dexie if duration ≥1 second, discards otherwise.
- `reRecord` clears `audio_blob` and `audio_mime_type` on the LocalExpense, resets state to `idle`.
- All errors are i18n keys (e.g., `recorder.error.permission_denied`).

## MIME Type Detection Utility

```typescript
function detectBestMimeType(): string;
```

Returns the best supported MIME type in priority order:
1. `audio/webm;codecs=opus`
2. `audio/mp4`
3. `audio/ogg;codecs=opus`
4. `''` (browser default)

Called once on component mount and cached for the session.

## i18n Keys Contract

**Namespace**: Root (same as existing keys in `ar.json` / `en.json`).

**New keys under `recorder` prefix**:

| Key | English | Arabic |
|-----|---------|--------|
| `recorder.hold_to_record` | Hold to record | اضغط مع الاستمرار للتسجيل |
| `recorder.recording` | Recording... | جاري التسجيل... |
| `recorder.release_to_stop` | Release to stop | ارفع إصبعك للإيقاف |
| `recorder.play` | Play | تشغيل |
| `recorder.pause` | Pause | إيقاف مؤقت |
| `recorder.re_record` | Re-record | إعادة التسجيل |
| `recorder.duration_format` | {{minutes}}:{{seconds}} | {{minutes}}:{{seconds}} |
| `recorder.max_duration_reached` | Maximum recording length reached | تم الوصول للحد الأقصى للتسجيل |
| `recorder.interrupted` | Recording was interrupted. Please try again. | تم قطع التسجيل. يرجى المحاولة مرة أخرى. |
| `recorder.error.permission_denied` | Microphone access is required. Please enable it in your device settings. | يلزم الوصول إلى الميكروفون. يرجى تفعيله من إعدادات جهازك. |
| `recorder.error.no_microphone` | No microphone found on this device. | لم يتم العثور على ميكروفون في هذا الجهاز. |
| `recorder.error.mic_in_use` | Microphone is in use by another app. | الميكروفون قيد الاستخدام من تطبيق آخر. |
| `recorder.error.unsupported` | Your browser does not support voice recording. Please update your browser. | متصفحك لا يدعم التسجيل الصوتي. يرجى تحديث المتصفح. |
| `recorder.error.storage_full` | Device storage is full. Please free some space. | مساحة التخزين ممتلئة. يرجى تحرير بعض المساحة. |

## Route Contract

| Route | Component | Auth Required | Query Params |
|-------|-----------|---------------|--------------|
| `/record` | `VoiceRecorder` | Yes | `expense?: string` (device_uuid of existing draft) |

The existing `/record` route in `App.tsx` already points to `RecordPage`. This feature replaces the placeholder content with the full VoiceRecorder implementation.
