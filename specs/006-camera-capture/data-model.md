# Data Model: Camera Capture Component

**Feature Branch**: `006-camera-capture`
**Date**: 2026-03-27

## Entities

### CapturedImage (Intermediate State — In-Memory Only)

Represents the image between capture/selection and user confirmation. Not persisted — exists only in React component state.

```typescript
interface CapturedImage {
  /** Compressed JPEG blob, ready for storage */
  blob: Blob;
  /** Object URL for preview rendering — must be revoked on cleanup */
  previewUrl: string;
  /** Original file size in bytes (before compression) */
  originalSize: number;
  /** Compressed file size in bytes (always ≤ 500KB = 512,000 bytes) */
  compressedSize: number;
}
```

**Lifecycle**:
1. Created after compression completes
2. `previewUrl` is generated via `URL.createObjectURL(blob)`
3. On "Confirm" → `blob` is written to `LocalExpense.image_blob`, then `URL.revokeObjectURL(previewUrl)`
4. On "Retake" or "Discard" → `URL.revokeObjectURL(previewUrl)`, object is discarded
5. On component unmount → cleanup via `URL.revokeObjectURL(previewUrl)` if still active

### LocalExpense.image_blob (Existing — Module 4)

The persistent storage field. Already defined in `src/db/types.ts`:

```typescript
// In LocalExpense interface (no changes needed)
image_blob: Blob | null;
```

**Storage**: IndexedDB via Dexie.js — blob stored natively (not base64)
**Constraint**: Single photo per expense (nullable)
**Access Pattern**: `updateExpense(deviceUuid, { image_blob: blob })` to save, `{ image_blob: null }` to remove

## State Machine

The `useCameraCapture` hook manages a simple state machine:

```
┌──────────┐   capture/select   ┌─────────────┐   confirm   ┌───────────┐
│  empty   │ ───────────────► │  previewing  │ ──────────► │  saved    │
└──────────┘                   └─────────────┘              └───────────┘
     ▲                              │    │                       │
     │         retake/discard       │    │    remove             │
     │◄─────────────────────────────┘    │◄──────────────────────┘
     │                                   │
     │         error                     │
     │◄──────────────────────────────────┘
     │         (returns to empty)
```

**States**:
- `empty` — No image captured, no existing image on expense. Shows capture buttons.
- `has-image` — Expense already has an `image_blob`. Shows preview with replace/remove options.
- `compressing` — Image selected, compression in progress. Shows loading indicator.
- `previewing` — Compression complete, showing preview with confirm/retake buttons.
- `error` — Compression or file read failed. Shows localized error message with retry option.

## Validation Rules

| Rule | Enforcement |
|------|-------------|
| Output must be JPEG | `fileType: 'image/jpeg'` in compression options |
| Output ≤ 500KB | `maxSizeMB: 0.5` in compression options |
| Longest edge ≤ 1920px | `maxWidthOrHeight: 1920` in compression options |
| One photo per expense | Enforced by singular `image_blob` field |
| EXIF orientation corrected | Handled by browser-image-compression internally |
| Input accepts images only | `accept="image/*"` on file input elements |
