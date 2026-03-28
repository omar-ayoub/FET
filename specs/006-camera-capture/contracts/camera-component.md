# Contract: CameraCapture Component

**Feature Branch**: `006-camera-capture`
**Date**: 2026-03-27

## Component Interface

### Props

```typescript
interface CameraCaptureProps {
  /** Device UUID of the expense to attach the image to */
  expenseDeviceUuid: string;
}
```

### Hook Interface

```typescript
interface UseCameraCaptureOptions {
  /** Device UUID of the expense */
  expenseDeviceUuid: string;
}

interface UseCameraCaptureReturn {
  /** Current state of the capture flow */
  state: 'empty' | 'has-image' | 'compressing' | 'previewing' | 'error';
  /** Preview URL for the current/captured image (null if no image) */
  previewUrl: string | null;
  /** Error message i18n key (null if no error) */
  error: string | null;
  /** Trigger camera capture (opens native camera on mobile) */
  capturePhoto: () => void;
  /** Trigger file selection (opens file picker / gallery) */
  selectPhoto: () => void;
  /** Confirm the previewed image and save to Dexie */
  confirmPhoto: () => Promise<void>;
  /** Discard the previewed image and return to capture */
  retakePhoto: () => void;
  /** Remove the existing image from the expense */
  removePhoto: () => Promise<void>;
}
```

## Compression Configuration

```typescript
// Passed to browser-image-compression
const COMPRESSION_OPTIONS = {
  maxSizeMB: 0.5,              // 500KB max output
  maxWidthOrHeight: 1920,      // Longest edge cap
  useWebWorker: true,          // Offload to Web Worker
  fileType: 'image/jpeg',      // Always output JPEG
  initialQuality: 0.8,         // Start at 80% quality
} as const;
```

## i18n Keys

All keys under the `camera` namespace:

```json
{
  "camera": {
    "take_photo": "Take Photo / التقاط صورة",
    "choose_photo": "Choose from Gallery / اختيار من المعرض",
    "confirm": "Use Photo / استخدام الصورة",
    "retake": "Retake / إعادة التقاط",
    "remove": "Remove Photo / إزالة الصورة",
    "compressing": "Processing... / جارٍ المعالجة...",
    "replace": "Replace Photo / استبدال الصورة",
    "error": {
      "compression_failed": "Could not process this image. Please try another. / تعذر معالجة هذه الصورة. يرجى المحاولة بصورة أخرى.",
      "file_too_large": "This file is too large to process. / هذا الملف كبير جدًا.",
      "invalid_format": "This file format is not supported. Please use JPEG or PNG. / صيغة الملف غير مدعومة. يرجى استخدام JPEG أو PNG.",
      "storage_full": "Device storage is full. Please free some space. / مساحة التخزين ممتلئة. يرجى تحرير بعض المساحة.",
      "heic_unsupported": "This image format requires conversion. Please retake the photo. / صيغة الصورة تحتاج تحويل. يرجى إعادة التقاط الصورة."
    }
  }
}
```

## File Input HTML Contracts

### Camera Capture (mobile: opens camera, desktop: file picker)
```html
<input type="file" accept="image/*" capture="environment" />
```

### Gallery/File Selection (shows chooser with gallery option)
```html
<input type="file" accept="image/*" />
```

Both inputs are hidden (`display: none`) and triggered programmatically via `.click()`.

## Storage Contract

```typescript
// Save image to expense
await updateExpense(deviceUuid, { image_blob: compressedBlob });

// Remove image from expense
await updateExpense(deviceUuid, { image_blob: null });

// Read existing image
const expense = await getExpense(deviceUuid);
if (expense?.image_blob) {
  const url = URL.createObjectURL(expense.image_blob);
  // render preview...
  URL.revokeObjectURL(url); // cleanup when done
}
```

## UI Layout Contract

The CameraCapture component renders in the RecordPage below the voice recorder section:

```
┌─────────────────────────────────┐
│           Header (56px)          │
├─────────────────────────────────┤
│     Voice Recorder Section       │
│     (existing)                   │
│                                  │
├─────────────────────────────────┤
│     Camera Capture Section       │  ← NEW
│                                  │
│  [empty state]                   │
│    📷 Take Photo  🖼 Choose      │
│                                  │
│  [previewing state]              │
│    ┌─────────────┐               │
│    │   Preview    │               │
│    └─────────────┘               │
│    ✓ Use Photo    ↻ Retake       │
│                                  │
│  [has-image state]               │
│    ┌─────────────┐               │
│    │   Preview    │               │
│    └─────────────┘               │
│    📷 Replace     🗑 Remove      │
│                                  │
├─────────────────────────────────┤
│         BottomNav (64px)         │
└─────────────────────────────────┘
```

## Accessibility

- All buttons: min 44×44px tap targets
- Image preview: `alt` text from i18n (`camera.preview_alt`)
- Buttons use `aria-label` from i18n keys
- Loading state shows `aria-busy="true"` on the container
- Error messages use `role="alert"` for screen reader announcement
