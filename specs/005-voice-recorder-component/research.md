# Research: Voice Recorder Component

**Feature Branch**: `005-voice-recorder-component`
**Date**: 2026-03-26
**Spec**: `specs/005-voice-recorder-component/spec.md`

---

## Overview

This document records technology decisions for the Voice Recorder Component. The component targets Chrome Android, Safari iOS 16.4+, and Firefox Android; must function fully offline; stores audio blobs in IndexedDB via Dexie.js; and requires no waveform visualization.

---

### 1. MediaRecorder API Cross-Browser Support

**Decision**: Use the native `MediaRecorder` API directly with a feature-detection guard, targeting Chrome 49+, Safari iOS 16.4+, Firefox 25+, and Chrome Android 49+.

**Rationale**:
- `MediaRecorder` is now available in all three required target browsers. Safari added `MediaRecorder` in Safari 14.1 (macOS) and iOS 14.5, with stable production-quality support from iOS 16.0+ and excellent support from iOS 16.4+.
- Chrome Android and Firefox Android have supported `MediaRecorder` since 2016 (Chrome 49, Firefox 25).
- No polyfill or wrapper library is needed for the target browser matrix. The `extendable-media-recorder` polyfill exists but adds ~60 KB and targets browsers below the project's minimum, making it unnecessary complexity.
- A runtime check (`typeof MediaRecorder !== 'undefined'`) must precede usage to display a fallback message (FR-016) for the vanishingly rare edge case of an unsupported browser.

**Alternatives considered**:
- **`extendable-media-recorder` + `extendable-media-recorder-wav-encoder`**: Polyfills MediaRecorder in browsers that lack it. Rejected — unnecessary for Safari iOS 16.4+, adds bundle weight, and introduces a non-standard encoding pipeline.
- **Web Audio API + custom encoder (e.g., `lamejs`)**: Records raw PCM via `ScriptProcessorNode`/`AudioWorklet` and encodes in JS. Rejected — high complexity, AudioWorklet requires service worker coordination for offline PWA, and `ScriptProcessorNode` is deprecated.
- **RecordRTC**: Popular wrapper library. Rejected — 180 KB unminified, adds unnecessary abstraction over native `MediaRecorder` for supported targets.

---

### 2. MIME Type Detection with `MediaRecorder.isTypeSupported()`

**Decision**: Probe MIME types at runtime using `MediaRecorder.isTypeSupported()` in the constitutionally mandated priority order: `audio/webm;codecs=opus` → `audio/mp4` → `audio/ogg;codecs=opus` → `''` (browser default). Store the resolved MIME type alongside the blob so playback and server upload can use it without re-detection.

**Rationale**:
- **`audio/webm;codecs=opus`**: Supported on Chrome (desktop and Android) and Firefox. Produces the smallest file sizes with Opus compression (~10–20 KB/s at 32 kbps). Not supported on any Apple platform (Safari macOS or iOS).
- **`audio/mp4`**: Safari iOS 16.4+'s native format. Uses AAC audio in an MPEG-4 container. Chrome and Edge on macOS also accept this type, but Chrome Android does not reliably. Must be the first fallback after WebM.
- **`audio/ogg;codecs=opus`**: Supported on Firefox Android and Firefox desktop. Not supported on Safari or Chrome. Third priority because `audio/webm;codecs=opus` covers Chrome cases already.
- **`''` (empty string / browser default)**: Final fallback — the browser picks its own container and codec. On Safari iOS this resolves to `audio/mp4`, on Chrome to `audio/webm`. The empty-string fallback must still be stored as the resolved actual MIME type, which should be read from `mediaRecorder.mimeType` after instantiation rather than left blank.
- Storing the MIME type with the blob is critical: an `audio/mp4` blob served with `audio/webm` Content-Type causes playback failure in `<audio>` elements.

**Detection snippet (TypeScript)**:
```ts
const MIME_PRIORITY = [
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

function resolvedMimeType(): string {
  for (const mime of MIME_PRIORITY) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return ''; // browser default
}
```

**Browser MIME type matrix**:

| MIME type | Chrome Android | Safari iOS 16.4+ | Firefox Android |
|---|---|---|---|
| `audio/webm;codecs=opus` | ✅ | ❌ | ✅ |
| `audio/mp4` | ❌ | ✅ | ❌ |
| `audio/ogg;codecs=opus` | ❌ | ❌ | ✅ (fallback) |
| browser default | webm | mp4 | webm |

**Alternatives considered**:
- **Static MIME type without feature detection**: Rejected — crashes `MediaRecorder` constructor on browsers that don't support the type; throws a `NotSupportedError` at instantiation time.
- **Always use empty string (browser default)**: Rejected — produces unknown MIME types that must be re-detected for `<audio src>` type hints, complicating playback and future server upload.

---

### 3. Safari / iOS MediaRecorder Quirks

**Decision**: Implement three specific mitigations for Safari iOS: (a) always use `audio/mp4` as the MIME type on iOS (detected via `isTypeSupported`), (b) handle `MediaRecorder` `error` events for audio session interruptions, and (c) call `mediaRecorder.stop()` synchronously on the `pagehide` / `visibilitychange` event to capture partial audio before backgrounding.

**Rationale**:

**Audio session conflicts**: iOS has a shared audio session managed by AVAudioSession. When a phone call arrives, the system interrupts the audio session. Safari fires a `MediaRecorder` `error` event or `dataavailable` with an empty/partial blob. The `onstop` callback may not fire reliably after an interruption. Mitigation: listen for `visibilitychange` (`document.hidden === true`) and call `mediaRecorder.stop()` immediately to flush any buffered audio before the session is terminated.

**Backgrounding behavior**: Safari iOS suspends JavaScript execution within ~5 seconds of the app being backgrounded if no audio playback is active. `MediaRecorder` recording ceases when the tab is backgrounded. The `dataavailable` event fires with whatever was captured. By listening for `visibilitychange` and `pagehide`, the component can proactively stop recording and save partial audio (if ≥1 second, per FR-008).

**`timeslice` parameter incompatibility**: Safari iOS prior to 17.0 had inconsistent support for the `timeslice` argument to `MediaRecorder.start(timeslice)` (which fires `dataavailable` in chunks). Mitigation: avoid `timeslice` for live duration tracking; instead use a `setInterval` counter for the UI timer and rely on a single `dataavailable` event after `stop()`.

**Codec**: Safari iOS produces `audio/mp4` (AAC-LC in an M4A/MPEG-4 container). This is the only format Safari supports. AAC-LC at Safari's default bitrate (~128 kbps) produces files approximately 1 MB/minute — acceptable for the 5-minute (10 MB) limit.

**`mimeType` property quirk**: On some iOS versions, `mediaRecorder.mimeType` is an empty string even after a successful recording. After `dataavailable`, resolve the actual type: if the stored MIME type is `''`, check `blob.type`; if `blob.type` is also empty, default to `audio/mp4` on iOS (detected via `navigator.userAgent` or a `isTypeSupported('audio/mp4')` test at component mount).

**Alternatives considered**:
- **AudioWorklet-based recording**: Would bypass AVAudioSession conflicts but requires a registered worker, significantly more complexity, and Safari's AudioWorklet support for PWA offline contexts has its own bugs.
- **Ignoring interruptions**: Rejected — silent crashes and empty blobs without user feedback violate FR-008 and SC-005.

---

### 4. Haptic Feedback via `navigator.vibrate()`

**Decision**: Use `navigator.vibrate()` wrapped in a feature-detection guard for recording start (single short pulse: 50 ms) and recording stop (double pulse: `[50, 50, 50]`). No fallback is needed when the API is unavailable.

**Rationale**:
- `navigator.vibrate()` is supported on Chrome Android and Firefox Android. It is intentionally not implemented on iOS Safari (Apple uses its own Taptic Engine, inaccessible from web APIs), macOS, or desktop browsers.
- The `if ('vibrate' in navigator)` guard prevents runtime errors on non-supporting browsers, making it a clean progressive enhancement (FR-012 says "where the device supports it").
- A 50 ms pulse is the standard recommendation for confirming a UI action (analogous to button press feedback). The double pulse on stop provides distinct tactile differentiation.
- No library is needed — the API surface is a single function call.

**Haptic pattern**:
```ts
const haptic = (pattern: number | number[]) => {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
};
// On start:
haptic(50);
// On stop:
haptic([50, 50, 50]);
```

**Alternatives considered**:
- **`@capacitor/haptics` or `react-native-haptic-feedback`**: These are native bridge APIs for Capacitor/React Native — not applicable to a Vite PWA.
- **CSS/Web Animations for tactile simulation**: Cannot produce actual vibration; only visual feedback. Not a substitute.
- **Always calling `vibrate()` without a guard**: Throws `TypeError` in browsers that don't implement it. Rejected.

---

### 5. Microphone Permission Handling via `navigator.mediaDevices.getUserMedia`

**Decision**: Request audio via `navigator.mediaDevices.getUserMedia({ audio: true })` at the point of first record attempt (deferred permission request, not on page load). Handle the three distinct error types: `NotAllowedError`, `NotFoundError`, and `NotReadableError` with distinct bilingual messages. Persist the `MediaStream` for the session and stop all tracks on component unmount.

**Rationale**:

**Deferred request (on user gesture)**: Browsers require a user gesture before allowing `getUserMedia`. Requesting permission on page load — without a gesture — is blocked by browsers and is also a poor UX pattern. The `pointerdown` event on the record button constitutes a user gesture, satisfying browser requirements. Checking `navigator.permissions.query({ name: 'microphone' })` at page load allows pre-checking the permission state to set the initial UI state (ready vs. permission-required) without triggering a prompt.

**Error types and messages**:
| Error name | Cause | User message |
|---|---|---|
| `NotAllowedError` | User denied permission, or permission is system-blocked | Explain how to enable microphone in browser/device settings |
| `NotFoundError` | No microphone device found on the device | "No microphone found on this device" |
| `NotReadableError` / `AbortError` | Hardware error or mic already in use | "Microphone is in use by another app — please close it and try again" |
| `SecurityError` | Non-secure context (not HTTPS) | Indicates a deployment problem — surface as generic error |
| `OverconstrainedError` | Constraints can't be satisfied | Should not occur with `{ audio: true }` — treat as generic error |

**Stream lifecycle**: Acquire the `MediaStream` once and reuse it across multiple recordings in the same session. Call `stream.getTracks().forEach(t => t.stop())` on component unmount to release the hardware. This avoids the overhead and the iOS permission prompt of re-acquiring the stream on each record attempt.

**Permission state pre-check**:
```ts
const permState = await navigator.permissions.query({ name: 'microphone' as PermissionName });
// 'granted' | 'denied' | 'prompt'
```
This is available in Chrome, Edge, Firefox. Safari iOS does not support `navigator.permissions.query` for `microphone` — treat the absence of this API gracefully (assume `'prompt'` state).

**Alternatives considered**:
- **Requesting permission on page mount**: Rejected — fires without a user gesture on some browsers (blocked), and shows a permission dialog before the user has decided to record, which is intrusive.
- **Re-acquiring `getUserMedia` for each recording**: Rejected — on iOS, each `getUserMedia` call can cause a brief audio session reconfiguration, adding latency and increasing the risk of audio session conflicts.

---

### 6. Hold-to-Record UX on Touch Devices (Pointer Events vs Touch Events)

**Decision**: Use the Pointer Events API (`onPointerDown`, `onPointerUp`, `onPointerCancel`, `onPointerLeave`) rather than Touch Events or Mouse Events. Call `element.setPointerCapture(event.pointerId)` on `pointerdown` to retain events even when the finger drifts outside the button boundary.

**Rationale**:

**Pointer Events vs Touch Events**:
- Pointer Events is the W3C-standardized unified API that covers mouse, touch, and stylus in a single event model. It is supported in Chrome 55+, Safari 13+, Firefox 59+, and all modern Android and iOS browsers.
- Touch Events are a legacy API, originally from iOS WebKit. They are still present in all mobile browsers but are not supported in desktop Chrome/Firefox without touch hardware. Pointer Events provide a strict superset of use cases.
- Mouse Events alone do not fire on touch without browser-synthesized compatibility events, which are delayed by ~300 ms on some browsers without `touch-action: none`.

**`setPointerCapture`**: After `pointerdown`, calling `element.setPointerCapture(event.pointerId)` routes all subsequent pointer events for that pointer to the element, even if the finger slides off the button. This is critical for the hold-to-record pattern — without capture, a `pointerleave` fires immediately when the finger moves slightly, stopping recording unexpectedly.

**`touch-action: none`**: Apply `touch-action: none` on the record button via CSS (or Tailwind `touch-none`) to suppress browser panning/zooming gestures on that element, preventing scroll from interfering with the hold gesture.

**300 ms hold guard**: The 300 ms minimum hold duration (FR-009) is implemented with a `setTimeout` started on `pointerdown`. If `pointerup` fires before the timeout clears, the timeout is cancelled and recording is not initiated. This naturally prevents accidental micro-recordings from taps.

**Pointer event handler map**:
| Event | Action |
|---|---|
| `pointerdown` | Set capture, start 300 ms hold timer |
| Hold timer fires | Initiate `getUserMedia` → `MediaRecorder.start()`, haptic 50 ms |
| `pointerup` | Clear timer (if recording active: stop recording); release capture |
| `pointercancel` | Clear timer; if recording, treat as interruption (save if ≥1 s) |
| `pointerleave` | No-op when capture is active (events are captured to element) |

**iOS `pointermove` scroll conflict**: On iOS Safari, a `pointerdown` that does not call `preventDefault()` may still trigger scroll if the gesture is sufficiently diagonal. `touch-action: none` on the record button is the CSS-level solution; no JS `preventDefault()` is needed on `pointermove`.

**Alternatives considered**:
- **Touch Events (`touchstart`/`touchend`)**: Work on all mobile browsers but require separate Mouse Event listeners for desktop/emulator testing and lack `setPointerCapture`. Rejected in favor of the unified Pointer Events model.
- **`mousedown`/`mouseup` only**: Fires with ~300 ms delay on touch devices without `touch-action` adjustment; does not support multi-touch. Rejected.
- **Long-press libraries (`react-long-press`, `use-long-press`)**: `use-long-press` (2 KB) handles the timer and pointer/touch unification but adds a dependency. Rejected — the hold pattern for this component is simple enough to implement directly, and a library adds upgrade maintenance burden. Re-evaluate if the hold interaction grows in complexity.
