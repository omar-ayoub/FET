# User Live Testing Log

## Session: 2026-03-28

### Environment
- **Platform**: Windows 11 Pro, Chrome (desktop)
- **Frontend**: Vite dev server (`npm run dev`)
- **Backend**: Docker Compose (`docker compose up -d`)
- **Branch**: `009-review-edit-sync`

---

### Test 1: Voice Recording Indicator
**Action**: Navigate to /record, hold to record
**Expected**: Animated bars reacting to voice input
**Result**: _Initial implementation showed 5 bars moving in lockstep (single RMS value)_
**Fix Applied**: Redesigned to use `getByteFrequencyData()` with 7 independent frequency bands. Lower bands (voice fundamentals) boosted 2.5x. Each bar now moves independently.
**Status**: Fixed — needs re-test

---

### Test 2: Transcription After Recording
**Action**: Record audio, release
**Expected**: Loading animation → transcribed text displayed
**Result**: Error: `"Could not transcribe. You can still review manually."`
**Root Cause 1**: Backend temp file created with `.audio` suffix — ffmpeg couldn't detect the webm/opus format
**Fix Applied**: Extract real extension from upload filename (`.webm`, `.mp4`, `.ogg`)
**Status**: Fixed — needs re-test

---

### Test 3: Transcription After Recording (second attempt)
**Action**: Record audio, release
**Expected**: Loading animation → transcribed text displayed
**Result**: Error: `"Audio normalization failed: TypeError: float() argument must be a string or a real number, not 'NoneType'"`
**Root Cause 2**: AI returned `{"amount": null}` — validation checked key existence (`"amount" in data`) but not null values, so `float(None)` crashed
**Root Cause 3**: The crash happened in extraction (after successful normalization + transcription) but the catch-all `except Exception` labeled it as "Audio normalization failed"
**Fixes Applied**:
1. Changed validation from `field in data` to `data.get(field) is not None` — null values now trigger the retry prompt to the AI
2. Restructured `process()` into three separate phases (normalization → transcription → extraction) with independent error handling. Extraction errors no longer block transcription — the transcribed text is still returned even if extraction fails
3. Added actual error details to the frontend error display

**Status**: Fixed — needs re-test

---

### Test 4: Audio Validation Too Strict
**Not directly observed** but discovered during code review
**Issue**: `validate_stream()` in `audio.py` rejected audio if ffmpeg wrote ANY output to stderr (including non-fatal warnings/metadata)
**Fix Applied**: Only fail on non-zero exit code; log stderr warnings at debug level
**Status**: Fixed (preventive)

---

### Test 5: Health Poller Timing
**Not directly observed** but discovered during implementation
**Issue**: `useHealthPoller` started with `isOnline: false` and didn't check until 30s interval or visibility change. Auto-transcription trigger wouldn't fire immediately after recording.
**Fix Applied**: Added immediate `checkHealth()` call on mount
**Status**: Fixed (preventive)

---

### Test 6: Transcription Not Visible in Expenses List
**Action**: Record audio → transcription succeeds → navigate to /expenses
**Expected**: Expense card shows vendor, amount, category from AI extraction + transcription text preview
**Result**: Card showed only "Unknown" and "-" — top-level fields (vendor, amount, category) are null on draft expenses; only `ai_extraction` snapshot and `raw_transcription` are populated at this stage
**Root Cause**: ExpensesPage read only top-level fields, never falling back to `ai_extraction` data. Also, `raw_transcription` was not displayed at all.
**Fix Applied**:
1. Added `getDisplayVendor`, `getDisplayAmount`, `getDisplayCategory` helpers that fall back to `ai_extraction` when top-level fields are null
2. Added `raw_transcription` preview with `line-clamp-2` on each expense card
**Status**: Fixed — needs re-test

---

## Pending Re-Tests

- [ ] Voice recording indicator — verify 7 bars animate independently with voice
- [ ] Transcription — verify end-to-end: record → loading → transcribed text appears
- [ ] Transcription with extraction — verify AI-extracted fields pre-fill the ReviewForm
- [ ] Expenses list — verify vendor, amount, category, and transcription preview appear on draft expenses
- [ ] Offline recording — verify offline banner appears and transcription triggers on reconnect
- [ ] Expense editing — tap expense in list → ReviewForm opens with correct values
- [ ] Sync edited expense — edit a synced expense → verify PUT request and re-sync
- [ ] Event log — navigate to Settings → verify log entries from recording/transcription flow

---

## Logging

### Frontend Event Log
The Settings page (`/settings`) now shows a live event log. Sources tracked:

| Source | Events |
|--------|--------|
| `health` | Backend connected/disconnected |
| `record` | Auto-trigger decisions (online/offline/deferred) |
| `ai` | Request sent, response received, errors |
| `transcription` | Pipeline start/end, expense updates |
| `sync` | Sync start, per-expense upload/update, errors |

### Backend Structured Logs
```bash
docker compose logs -f api   # Follow API logs
```
Key events: `transcription_started`, `transcription_completed`, `extraction_started`, `extraction_retry_triggered`, `process_normalization_failed`, `process_extraction_error`

---

## Known Issues

1. Pre-existing test failures in `useHealthPoller.test.ts`, `useCameraCapture.test.ts`, `useSyncService.test.ts` — unrelated to current changes
