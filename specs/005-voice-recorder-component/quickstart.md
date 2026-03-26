# Quickstart: Voice Recorder Component

**Feature**: 005-voice-recorder-component | **Date**: 2026-03-26

## Prerequisites

- Node.js 20+ and npm installed
- Module 1 (Frontend PWA Shell) completed — `src/` with React, Vite, Tailwind, i18n
- Module 4 (Dexie Offline Store) completed — `src/db/` with LocalExpense table
- Module 3 (PIN Auth) completed — AuthContext with `employee.id`
- A device or browser with microphone access (Chrome, Safari iOS 16.4+, or Firefox)

## Development

```bash
# Start the dev server
npm run dev

# Navigate to the record page
# http://localhost:5173/record          (new expense)
# http://localhost:5173/record?expense=<uuid>  (existing draft)
```

## Testing

```bash
# Unit tests (hooks, utilities)
npx vitest run src/hooks/__tests__/useVoiceRecorder.test.ts

# All tests
npx vitest run
```

### Manual Testing Checklist

1. **Chrome Android**: Hold record button → verify `audio/webm;codecs=opus` MIME type in Dexie
2. **Safari iOS**: Hold record button → verify `audio/mp4` MIME type in Dexie
3. **Permission denied**: Deny microphone → verify bilingual error message
4. **Interruption**: Start recording, switch apps → verify partial audio saved or message shown
5. **Re-record**: Complete recording, tap re-record → verify old audio replaced
6. **Playback**: Complete recording, tap play → verify audio plays back
7. **Landscape**: Rotate device → verify layout adapts
8. **Tap prevention**: Quick tap (not hold) → verify no recording starts

### Browser DevTools Tips

- **Microphone on desktop**: Chrome DevTools → Sensors → allows simulating permission states
- **IndexedDB inspection**: Chrome DevTools → Application → IndexedDB → PillarsVoiceOps → expenses
- **Throttle to offline**: Chrome DevTools → Network → Offline → verify recording still works

## File Structure

```
src/
├── hooks/
│   └── useVoiceRecorder.ts       # Core recording logic hook
├── pages/
│   └── RecordPage.tsx            # Updated: full VoiceRecorder UI (replaces placeholder)
├── components/
│   └── AudioPlayback.tsx         # Play/pause control with elapsed time
├── utils/
│   └── mimeDetection.ts          # detectBestMimeType() utility
└── i18n/
    └── locales/
        ├── en.json               # Updated: recorder.* keys added
        └── ar.json               # Updated: recorder.* keys added
```
