# Tasks: Camera Capture Component

**Input**: Design documents from `/specs/006-camera-capture/`
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/camera-component.md

**Tests**: Unit tests included — spec mentions Vitest tests for hook and compression utility.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup

**Purpose**: Install dependency and create foundational utility

- [X] T001 Install `browser-image-compression` dependency via `npm install browser-image-compression`
- [X] T002 [P] Add i18n `camera.*` keys to `src/i18n/locales/en.json` per contracts/camera-component.md
- [X] T003 [P] Add i18n `camera.*` keys to `src/i18n/locales/ar.json` per contracts/camera-component.md

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core utility and hook that ALL user stories depend on

**⚠️ CRITICAL**: No user story UI work can begin until this phase is complete

- [X] T004 Create compression wrapper with `COMPRESSION_OPTIONS` config in `src/utils/imageCompression.ts` — export `compressImage(file: File): Promise<Blob>` using browser-image-compression with `maxSizeMB: 0.5`, `maxWidthOrHeight: 1920`, `useWebWorker: true`, `fileType: 'image/jpeg'`, `initialQuality: 0.8`
- [X] T005 Create `CapturedImage` interface in `src/hooks/useCameraCapture.ts` per data-model.md — `blob`, `previewUrl`, `originalSize`, `compressedSize` fields
- [X] T006 Implement `useCameraCapture` hook state machine in `src/hooks/useCameraCapture.ts` — states: `empty`, `has-image`, `compressing`, `previewing`, `error`; actions: `capturePhoto`, `selectPhoto`, `confirmPhoto`, `retakePhoto`, `removePhoto`; uses hidden file input refs, calls `compressImage`, reads/writes `LocalExpense.image_blob` via Dexie, manages `URL.createObjectURL`/`revokeObjectURL` lifecycle
- [X] T007 [P] Write unit tests for `compressImage` utility in `src/utils/imageCompression.test.ts` — verify compression options are passed correctly, output is JPEG, mock browser-image-compression
- [X] T008 [P] Write unit tests for `useCameraCapture` hook in `src/hooks/useCameraCapture.test.ts` — test state transitions (empty→compressing→previewing→saved, previewing→empty on retake, has-image→empty on remove), mock Dexie and compression

**Checkpoint**: Hook and utility ready — component implementation can begin

---

## Phase 3: User Story 1 — Capture Receipt Photo on Mobile (Priority: P1) 🎯 MVP

**Goal**: Field employee taps capture button, rear camera opens, photo is compressed, previewed, and stored in Dexie.js LocalExpense

**Independent Test**: Tap capture button on mobile → take photo → see preview → tap "Use Photo" → verify `image_blob` stored in Dexie

### Implementation for User Story 1

- [X] T009 [US1] Create `CameraCapture` component in `src/components/CameraCapture.tsx` — render empty state with "Take Photo" button (hidden `<input type="file" accept="image/*" capture="environment">`), compressing state with loading indicator (`aria-busy="true"`), previewing state with image preview + "Use Photo" / "Retake" buttons; all text via `t('camera.*')`; all buttons ≥44×44px; use `useCameraCapture` hook
- [X] T010 [US1] Integrate `CameraCapture` into `src/pages/RecordPage.tsx` — add `<CameraCapture expenseDeviceUuid={deviceUuid} />` below the voice recorder section per UI layout contract

**Checkpoint**: Mobile capture flow works end-to-end — photo → compress → preview → confirm → stored in IndexedDB

---

## Phase 4: User Story 2 — Upload Receipt Photo on Desktop (Priority: P2)

**Goal**: Desktop user clicks capture button, file picker opens, selected image is compressed and stored identically to mobile flow

**Independent Test**: Click capture button on desktop → select image file → see preview → confirm → verify stored

### Implementation for User Story 2

- [X] T011 [US2] Add "Choose from Gallery" button to `CameraCapture` component in `src/components/CameraCapture.tsx` — second hidden `<input type="file" accept="image/*">` (no `capture` attribute), triggered by `selectPhoto`; renders alongside "Take Photo" in empty and has-image states

**Checkpoint**: Desktop file upload works — both camera capture and file picker paths produce identical compressed output

---

## Phase 5: User Story 3 — Handle iOS Photo Orientation (Priority: P2)

**Goal**: EXIF-rotated photos from iOS display correctly in preview and stored blob

**Independent Test**: Upload a known EXIF-rotated test image → verify preview displays upright → verify stored blob displays upright

### Implementation for User Story 3

- [X] T012 [US3] Verify EXIF orientation handling in `src/utils/imageCompression.ts` — browser-image-compression handles this internally; add a unit test in `src/utils/imageCompression.test.ts` that confirms the library is called with settings that enable EXIF correction (default behavior); no code changes expected unless testing reveals an issue

**Checkpoint**: iOS photos display correctly — EXIF rotation metadata is applied during compression

---

## Phase 6: User Story 4 — Retake, Replace, or Remove Photo (Priority: P3)

**Goal**: User can replace an existing photo or remove it entirely

**Independent Test**: Capture photo → remove it → verify `image_blob` is null; capture photo → replace with new photo → verify only new image stored

### Implementation for User Story 4

- [X] T013 [US4] Add `has-image` state UI to `CameraCapture` component in `src/components/CameraCapture.tsx` — when expense already has `image_blob`: show preview with "Replace Photo" and "Remove Photo" buttons; "Replace" triggers capture/select flow, "Remove" calls `removePhoto` to set `image_blob` to null
- [X] T014 [US4] Implement existing image loading in `useCameraCapture` hook in `src/hooks/useCameraCapture.ts` — on mount, check if `LocalExpense` has existing `image_blob`; if so, create preview URL and set state to `has-image`

**Checkpoint**: Full CRUD on receipt photos — capture, preview, replace, remove all functional

---

## Phase 7: User Story 5 — Error Handling with Bilingual Messages (Priority: P3)

**Goal**: Graceful error handling with localized messages in Arabic or English

**Independent Test**: Simulate camera denial → verify file picker fallback; upload corrupt file → verify localized error appears

### Implementation for User Story 5

- [X] T015 [US5] Add error state UI to `CameraCapture` component in `src/components/CameraCapture.tsx` — render error message from `t(error)` i18n key with `role="alert"`, show retry button; handle specific error keys: `camera.error.compression_failed`, `camera.error.file_too_large`, `camera.error.invalid_format`, `camera.error.storage_full`, `camera.error.heic_unsupported`
- [X] T016 [US5] Add error handling to `useCameraCapture` hook in `src/hooks/useCameraCapture.ts` — catch compression errors (set appropriate i18n error key), handle storage quota exceeded (`QuotaExceededError`), validate file type before compression, handle HEIC detection and lazy `heic2any` import with fallback error
- [X] T017 [US5] Add HEIC-to-JPEG conversion support in `src/utils/imageCompression.ts` — detect HEIC/HEIF mime type, attempt Safari native decode first, lazy-load `heic2any` as fallback, return localized error key if conversion fails

**Checkpoint**: All error paths handled gracefully with bilingual messages

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements affecting multiple user stories

- [X] T018 Add `camera.preview_alt` i18n key and `aria-label` attributes to all buttons in `src/components/CameraCapture.tsx` for accessibility compliance
- [X] T019 Add guard against multiple rapid captures in `useCameraCapture` hook in `src/hooks/useCameraCapture.ts` — ignore capture/select triggers while state is `compressing`
- [X] T020 Run `npx vitest run` to verify all unit tests pass
- [X] T021 Validate quickstart.md steps — install dependency, start dev server, verify component renders

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on T001 (dependency installed)
- **US1 (Phase 3)**: Depends on Phase 2 completion (hook + utility ready)
- **US2 (Phase 4)**: Depends on Phase 3 (extends CameraCapture component from US1)
- **US3 (Phase 5)**: Depends on Phase 2 only (utility-level verification)
- **US4 (Phase 6)**: Depends on Phase 3 (extends component with has-image state)
- **US5 (Phase 7)**: Depends on Phase 3 (extends component with error state)
- **Polish (Phase 8)**: Depends on all user stories complete

### User Story Dependencies

- **US1 (P1)**: Foundational → US1 (core capture flow — MVP)
- **US2 (P2)**: US1 → US2 (adds gallery button to existing component)
- **US3 (P2)**: Foundational → US3 (can run in parallel with US1/US2, only touches utility tests)
- **US4 (P3)**: US1 → US4 (adds has-image state to existing component)
- **US5 (P3)**: US1 → US5 (adds error state to existing component)

### Parallel Opportunities

- T002 + T003 (i18n files — different files)
- T007 + T008 (test files — different files)
- US3 can run in parallel with US2 (different files)
- US4 and US5 can run in parallel (different concerns, but both modify CameraCapture.tsx — coordinate)

---

## Parallel Example: Phase 1

```bash
# These can run in parallel (different files):
Task T002: "Add i18n camera keys to en.json"
Task T003: "Add i18n camera keys to ar.json"
```

## Parallel Example: Phase 2

```bash
# These can run in parallel (different files):
Task T007: "Unit tests for imageCompression.ts"
Task T008: "Unit tests for useCameraCapture.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T003)
2. Complete Phase 2: Foundational (T004–T008)
3. Complete Phase 3: US1 (T009–T010)
4. **STOP and VALIDATE**: Test capture → compress → preview → confirm on mobile
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → Core infrastructure ready
2. US1 → Mobile capture works → MVP!
3. US2 → Desktop file upload works
4. US3 → iOS orientation verified
5. US4 → Replace/remove photo works
6. US5 → Error handling complete
7. Polish → Accessibility, guards, validation

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story
- `browser-image-compression` handles EXIF correction internally — US3 is primarily verification
- HEIC support (US5) uses lazy-loaded `heic2any` — 0KB main bundle impact
- All UI text uses `t()` — no hardcoded strings
- All buttons ≥ 44×44px tap targets
- Logical properties only (ps-*, pe-*, ms-*, me-*) — no pl-*/pr-*
