# Feature Specification: Camera Capture Component

**Feature Branch**: `006-camera-capture`
**Created**: 2026-03-26
**Status**: Draft
**Input**: User description: "Camera Capture Component — Implement receipt photo capture with client-side compression. Must include CameraCapture React component, client-side image compression to JPEG <500KB, image preview with retake option, store to Dexie.js LocalExpense, handle both camera and file upload, bilingual error messages, and EXIF orientation correction."

## Clarifications

### Session 2026-03-26

- Q: What are the maximum compressed image dimensions? → A: 1920px longest edge — sufficient for receipt text legibility while keeping file size under 500KB.
- Q: Single photo or multiple photos per expense? → A: Single photo per expense — matches the existing singular `image_blob` field in LocalExpense.
- Q: Can users delete a photo without replacing it? → A: Yes, a "Remove Photo" action allows deletion without requiring a replacement.
- Q: What JPEG compression quality target? → A: Start at 80% quality, iteratively reduce to meet the 500KB size constraint.
- Q: Should the component show file size metadata to the user? → A: No — keep the UI simple; compression details are hidden from field employees.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Capture Receipt Photo on Mobile (Priority: P1)

A field employee opens the expense form on their mobile phone and taps the camera button. The device's rear camera launches immediately. They photograph the receipt, see a preview of the compressed image, and confirm it. The image is saved to the local expense record — no network required.

**Why this priority**: Receipt photo capture is the core purpose of this component. Without it, the feature has no value.

**Independent Test**: Can be fully tested by tapping the capture button on a mobile device, taking a photo, confirming the preview, and verifying the image appears in the Dexie.js LocalExpense record.

**Acceptance Scenarios**:

1. **Given** the user is on a mobile device with a camera, **When** they tap the capture button, **Then** the native camera app opens with the rear-facing camera
2. **Given** the user has taken a photo, **When** the camera returns the image, **Then** a preview is displayed showing the compressed image
3. **Given** the user confirms the preview, **When** they tap "Use Photo", **Then** the compressed JPEG is stored in the `image_blob` field of the associated LocalExpense record
4. **Given** the user sees the preview, **When** they tap "Retake", **Then** the camera reopens and the previous image is discarded

---

### User Story 2 - Upload Receipt Photo on Desktop (Priority: P2)

A user on a desktop computer (no camera) clicks the capture button. A file picker dialog opens allowing them to select an image file from their computer. The selected image is compressed, previewed, and stored identically to the mobile flow.

**Why this priority**: Desktop fallback ensures the component works across all devices, not just mobile.

**Independent Test**: Can be tested by clicking the capture button on a desktop browser, selecting a JPEG or PNG file, and verifying preview and storage work correctly.

**Acceptance Scenarios**:

1. **Given** the user is on a desktop browser without camera, **When** they click the capture button, **Then** a file picker dialog opens accepting image files
2. **Given** the user selects a valid image file, **When** the file is loaded, **Then** it is compressed and previewed the same as a camera capture
3. **Given** the user selects a very large image (>10MB), **When** compression runs, **Then** the output is still under 500KB and the user is not blocked

---

### User Story 3 - Handle iOS Photo Orientation (Priority: P2)

An iPhone user takes a portrait photo of a receipt. Despite iOS embedding EXIF rotation metadata (causing the raw image to appear sideways), the preview and stored image display in the correct upright orientation.

**Why this priority**: Without orientation correction, a significant percentage of iOS photos would appear rotated, making receipts unreadable.

**Independent Test**: Can be tested by uploading a known EXIF-rotated test image and verifying the preview and stored blob display upright.

**Acceptance Scenarios**:

1. **Given** the user captures a photo on iOS with EXIF rotation metadata, **When** the image is processed, **Then** the preview displays the image in correct orientation
2. **Given** the stored image blob is later retrieved, **When** it is rendered, **Then** it displays in correct upright orientation (EXIF metadata applied or stripped after correction)

---

### User Story 4 - Retake, Replace, or Remove Photo (Priority: P3)

A user has already attached a receipt photo to an expense. They can retake it (replace with a new photo) or remove it entirely without a replacement.

**Why this priority**: Retake and remove are important for usability but secondary to initial capture.

**Independent Test**: Can be tested by capturing a photo, then removing it and verifying the image_blob is cleared, or capturing a replacement and verifying only the new image is stored.

**Acceptance Scenarios**:

1. **Given** the expense already has an `image_blob`, **When** the user initiates a new capture, **Then** the camera/file picker opens normally
2. **Given** the user confirms the new photo, **When** it is saved, **Then** the previous image blob is replaced with the new one
3. **Given** the user cancels the retake, **When** they dismiss the camera/picker, **Then** the original image remains unchanged
4. **Given** the expense has an `image_blob`, **When** the user taps "Remove Photo", **Then** the `image_blob` is set to null and the preview is cleared

---

### User Story 5 - Error Handling with Bilingual Messages (Priority: P3)

A user on a browser that doesn't support camera access (or has denied camera permissions) taps the capture button. They see a clear error message in their selected language (Arabic or English) explaining the issue and offering an alternative (file upload).

**Why this priority**: Graceful error handling prevents user confusion but is not part of the happy path.

**Independent Test**: Can be tested by simulating camera permission denial and verifying the appropriate localized error message appears.

**Acceptance Scenarios**:

1. **Given** the user's browser does not support camera access, **When** they tap the capture button, **Then** the file picker opens as fallback (no error shown)
2. **Given** an image processing error occurs (e.g., corrupt file), **When** the error is detected, **Then** a localized error message appears in the user's selected language (Arabic or English)
3. **Given** the user is in Arabic mode, **When** any error message displays, **Then** the message is in Arabic with correct RTL layout

---

### Edge Cases

- **HEIC format from iOS**: HEIC images are converted to JPEG during the compression step; if the browser cannot decode HEIC, a localized error message instructs the user to retake in JPEG mode
- **Very large source images (>10MB)**: Compression pipeline handles gracefully with a progress indicator; output remains under 500KB
- **Camera not available on desktop**: Seamless fallback to file picker — no error shown, just the file dialog
- **User cancels camera/file picker**: No image is stored; existing image (if any) remains unchanged
- **Corrupt or unreadable image file**: User sees a localized error message and can retry
- **Storage quota exceeded**: If local storage is full, a localized error message informs the user to free space
- **Multiple rapid captures**: If user taps capture button repeatedly, only one capture session is active at a time
- **Image dimensions exceed 1920px**: Longest edge is scaled down to 1920px during compression; aspect ratio is preserved

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a capture button that triggers the device camera on mobile (rear-facing by default) or a file picker on desktop
- **FR-002**: System MUST compress all captured/selected images to JPEG format with output size under 500KB, starting at 80% quality and iteratively reducing if needed
- **FR-003**: System MUST scale images so the longest edge does not exceed 1920px, preserving aspect ratio
- **FR-004**: System MUST display a preview of the compressed image before the user confirms storage
- **FR-005**: System MUST provide a "Retake" option in the preview that discards the current image and reopens the capture flow
- **FR-006**: System MUST provide a "Confirm" option that stores the compressed image in the LocalExpense `image_blob` field
- **FR-007**: System MUST correct EXIF orientation metadata so images display upright regardless of device orientation during capture
- **FR-008**: System MUST display all user-facing text (labels, errors, instructions) in the user's selected language (Arabic or English) using the i18n system
- **FR-009**: System MUST handle HEIC format images from iOS by converting them to JPEG, or showing a localized error if conversion is not possible
- **FR-010**: System MUST handle source images larger than 10MB without crashing or freezing the UI
- **FR-011**: System MUST gracefully fall back to file picker when camera hardware is not available
- **FR-012**: System MUST allow replacing an existing receipt photo on an expense by repeating the capture flow
- **FR-013**: System MUST show a loading/progress indicator during image compression for large files
- **FR-014**: All interactive elements (capture button, retake, confirm, remove) MUST meet minimum 44×44px tap target size
- **FR-015**: System MUST support exactly one photo per expense (single `image_blob`, not multiple)
- **FR-016**: System MUST provide a "Remove Photo" action that clears the `image_blob` without requiring a replacement
- **FR-017**: System MUST NOT display file size or compression metadata to the user — the UI shows only the image preview and action buttons

### Key Entities

- **CapturedImage**: Represents the intermediate state between capture and storage — contains the compressed image data, a visual preview, original dimensions, and compressed dimensions (max 1920px longest edge)
- **LocalExpense.image_blob**: The target storage field where the final compressed JPEG is persisted — single Blob, nullable (defined in Module 4 data model)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can capture and store a receipt photo in under 10 seconds (from tap to confirmed storage) on a mid-range mobile device
- **SC-002**: All stored images are JPEG format, under 500KB, and no larger than 1920px on the longest edge
- **SC-003**: 100% of photos captured on iOS devices display in correct orientation (no sideways or upside-down images)
- **SC-004**: Users on desktop browsers can attach receipt images via file upload with no degradation in functionality compared to mobile capture
- **SC-005**: All error messages display in the user's selected language (Arabic or English)
- **SC-006**: The capture flow works entirely offline — no network requests are made at any point
- **SC-007**: Source images up to 15MB are successfully compressed without the application becoming unresponsive

## Assumptions

- The native file input with capture attribute is used rather than direct camera API access — this delegates camera handling to the OS for maximum cross-platform reliability
- The `image_blob` field in LocalExpense (Module 4 Dexie store) is already available and accepts Blob values
- Browser-native EXIF orientation handling is supplemented by canvas-based correction to ensure the stored image itself is orientation-corrected
- HEIC-to-JPEG conversion may not be possible in all browsers; the fallback is an error message asking the user to retake
- The compression target of 500KB is a maximum — typical receipts should compress to well under this limit
- The component will be used within the expense creation/editing flow and receives the identifier of the target LocalExpense as input
- Each expense has exactly one photo slot — the data model's singular `image_blob` field is the constraint

## Dependencies

- **Module 1 (Frontend PWA Shell)**: BaseLayout, i18n infrastructure, styling system
- **Module 4 (Dexie.js Offline Store)**: LocalExpense table with `image_blob` field, database instance
