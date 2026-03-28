# Research: Camera Capture Component

**Feature Branch**: `006-camera-capture`
**Date**: 2026-03-27

## Decision 1: Client-Side Image Compression Library

**Decision**: Use `browser-image-compression`

**Rationale**:
- Built-in `maxSizeMB` option performs iterative quality reduction automatically — set `maxSizeMB: 0.5` and it converges to the 500KB target
- `maxWidthOrHeight: 1920` is a first-class option — handles resize + aspect ratio preservation
- Runs in a Web Worker by default, keeping main thread responsive on mid-range phones
- Handles EXIF orientation correction internally — output blob is physically rotated
- ~28KB min+gz bundle cost

**Alternatives Considered**:
- **compressorjs** (~12KB): No iterative size targeting — takes a `quality` float and produces whatever size results. Would need a custom retry loop, negating the smaller bundle advantage. Also runs on main thread.
- **Manual canvas approach** (0KB): Would require reimplementing browser-image-compression (~50+ lines for EXIF handling alone, plus resize/quality loop). Not worth the maintenance cost.

## Decision 2: HEIC to JPEG Conversion

**Decision**: Progressive strategy — Safari native decoding first, lazy-loaded `heic2any` fallback

**Rationale**:
- Most HEIC files originate from iPhones running Safari, which natively decodes HEIC via `createImageBitmap()` — zero bundle cost
- For the rare case of HEIC uploaded on Chrome/Firefox, lazy-load `heic2any` (~180KB) via dynamic `import()` only when needed
- Main bundle impact: 0KB for HEIC support

**Alternatives Considered**:
- **Always bundle heic2any**: +180KB to main bundle for a rare use case — rejected
- **Reject HEIC entirely**: Would frustrate iPhone users who save photos as HEIC — rejected

## Decision 3: EXIF Orientation Correction

**Decision**: Rely on browser-image-compression's built-in EXIF handling — no separate library needed

**Rationale**:
- browser-image-compression reads the EXIF orientation tag and applies canvas transforms before output — the output blob is physically oriented correctly
- Target browsers (Chrome 81+, Safari 13.1+) auto-apply orientation in `createImageBitmap()`, which the library uses internally
- A library like `exifr` (~15KB) would only be needed for reading other EXIF data (GPS, date) — not required for this module

**Alternatives Considered**:
- **exifr**: +15KB for functionality we don't need yet — can be added later if GPS geotagging is required

## Decision 4: File Input `capture` Attribute Strategy

**Decision**: Do NOT use the `capture` attribute by default; provide two UI paths

**Rationale**:
- On iOS Safari, `capture="environment"` forces camera-only — **removes the ability to pick from the photo gallery**
- Field workers may want to photograph a receipt OR upload a previously taken photo
- Solution: Two actions in the UI:
  1. "Take Photo" — `<input type="file" accept="image/*" capture="environment">` (opens camera directly)
  2. "Choose from Gallery" — `<input type="file" accept="image/*">` (shows chooser with gallery option)
- On desktop, both open a file picker — correct behavior

**Alternatives Considered**:
- **Single input with capture**: Locks out gallery on iOS — rejected
- **Single input without capture**: On mobile, shows a chooser dialog every time (extra tap for camera) — acceptable but less convenient for the primary use case (direct photo capture)

## Decision 5: Compression Quality Iteration

**Decision**: Use browser-image-compression's built-in iterative algorithm — no custom loop

**Rationale**:
- The library starts at ~0.8 quality, compresses, checks against maxSizeMB, and reduces quality by ~0.05 per iteration
- At 1920px max dimension, most phone photos hit <500KB on the first or second pass
- Receipt/document photos (lower visual complexity) typically meet the target at quality 0.8 without reduction
- Empirical data: quality 0.8 at 1920px → 400-700KB typical; quality 0.7 → 250-500KB

## Decision 6: IndexedDB Blob Storage

**Decision**: Store blobs directly in the existing LocalExpense.image_blob field via Dexie.js

**Rationale**:
- The `image_blob: Blob | null` field already exists in LocalExpense (Module 4)
- Dexie.js stores blobs natively in IndexedDB — no base64 encoding (which would be ~33% larger)
- At 500KB per image with ~1GB iOS quota, can store ~2000 photos offline before sync
- Installed PWAs (Add to Home Screen) are exempt from Safari's 7-day eviction rule (iOS 16.4+)
- Use `updateExpense(deviceUuid, { image_blob: compressedBlob })` — same pattern as audio blob storage

**Alternatives Considered**:
- **Separate photos table**: Adds schema complexity for no benefit — the 1:1 expense-to-photo relationship is already modeled by the singular `image_blob` field
- **Base64 string storage**: ~33% larger, slower to encode/decode — rejected

## Bundle Impact Summary

| Addition | Size Impact |
|----------|-------------|
| browser-image-compression | +~28KB gzipped |
| HEIC support (lazy) | 0KB main bundle (+180KB lazy on demand) |
| EXIF handling | 0KB (included in browser-image-compression) |
| **Total** | **~28KB gzipped** |
