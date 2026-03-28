# Quickstart: Camera Capture Component

**Feature Branch**: `006-camera-capture`

## Prerequisites

- Module 1 (Frontend PWA Shell) — completed
- Module 4 (Dexie.js Offline Store) — completed
- Node.js 20+, npm

## Setup

```bash
# Switch to feature branch
git checkout 006-camera-capture

# Install new dependency
npm install browser-image-compression

# Start dev server
npm run dev
```

## New Dependency

| Package | Version | Purpose |
|---------|---------|---------|
| `browser-image-compression` | `^2.0.0` | Client-side JPEG compression with EXIF correction, Web Worker support |

## New Files

```
src/
├── hooks/
│   └── useCameraCapture.ts       # Camera capture hook (state machine, compression, storage)
├── components/
│   └── CameraCapture.tsx          # Camera capture UI component (preview, buttons)
└── utils/
    └── imageCompression.ts        # Compression wrapper (browser-image-compression config)
```

## Modified Files

```
src/
├── pages/
│   └── RecordPage.tsx             # Add CameraCapture component below voice recorder
└── i18n/locales/
    ├── ar.json                    # Add camera.* translation keys
    └── en.json                    # Add camera.* translation keys
```

## Usage

```tsx
import { CameraCapture } from '../components/CameraCapture';

// In a page component with an expense context:
<CameraCapture expenseDeviceUuid={deviceUuid} />
```

## Testing

```bash
# Unit tests
npx vitest run src/hooks/useCameraCapture.test.ts
npx vitest run src/utils/imageCompression.test.ts

# All tests
npx vitest run
```

## Key Behaviors

- **Mobile**: "Take Photo" opens rear camera directly; "Choose from Gallery" opens photo picker
- **Desktop**: Both buttons open file picker dialog
- **Compression**: Automatic — images compressed to JPEG ≤500KB, ≤1920px longest edge
- **EXIF**: Orientation auto-corrected — stored blob is physically rotated
- **Offline**: Fully offline — no network requests, stored in IndexedDB via Dexie.js
- **Bilingual**: All UI text uses `t()` — supports Arabic (RTL) and English (LTR)
