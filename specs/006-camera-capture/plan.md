# Implementation Plan: Camera Capture Component

**Branch**: `006-camera-capture` | **Date**: 2026-03-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/006-camera-capture/spec.md`

## Summary

Implement a CameraCapture React component for receipt photo capture with client-side JPEG compression (≤500KB, ≤1920px), EXIF orientation correction, image preview with retake/confirm/remove actions, and Dexie.js storage. Uses `browser-image-compression` library for Web Worker-based compression with iterative quality reduction. Supports both camera capture (mobile) and file upload (desktop) with bilingual error messages.

## Technical Context

**Language/Version**: TypeScript 5.6+ (strict mode), React 18+
**Primary Dependencies**: browser-image-compression (~28KB gz), Dexie.js v4 (existing), react-i18next (existing)
**Storage**: IndexedDB via Dexie.js — `LocalExpense.image_blob` field (already defined in Module 4)
**Testing**: Vitest (unit tests for hook and compression utility)
**Target Platform**: PWA — Chrome (Android), Safari (iOS 16.4+), Chrome (Desktop)
**Project Type**: Frontend component within existing PWA
**Performance Goals**: Capture-to-confirmed-storage in <10 seconds on mid-range mobile; main thread not blocked during compression
**Constraints**: Fully offline (no network), compressed output ≤500KB JPEG, precache budget <2MB total
**Scale/Scope**: Single component + hook + utility, integrated into existing RecordPage

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Offline-First (NON-NEGOTIABLE) | ✅ PASS | No network requests. Image stored in IndexedDB via Dexie.js. browser-image-compression runs entirely client-side. |
| II. Human-in-the-Loop | ✅ N/A | No AI processing in this module. User manually captures and confirms photos. |
| III. Self-Learning AI | ✅ N/A | No AI extraction in this module. |
| IV. Bilingual Arabic/English UX | ✅ PASS | All UI text uses `t()` with `camera.*` i18n keys. RTL/LTR via logical properties. Western numerals only. |
| V. Audio Format Safety | ✅ N/A | No audio handling in this module. |
| VI. Idempotent Sync | ✅ N/A | No sync in this module. Image stored locally; sync handled by Module 10. |
| VII. PIN Authentication | ✅ N/A | Component used within authenticated routes (existing ProtectedRoute). |
| VIII. Strict Tech Stack | ✅ PASS | React 18+ functional component, TypeScript strict, Tailwind CSS 4, Dexie.js v4, Vite. No substitutions. |

**Post-Phase 1 Re-check**: All gates remain PASS. No new dependencies violate the constitution. `browser-image-compression` is a client-side library consistent with offline-first architecture.

## Project Structure

### Documentation (this feature)

```text
specs/006-camera-capture/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Technology decisions
├── data-model.md        # CapturedImage interface, state machine
├── quickstart.md        # Developer setup guide
└── contracts/
    └── camera-component.md  # Component API, i18n keys, UI layout
```

### Source Code (repository root)

```text
src/
├── components/
│   └── CameraCapture.tsx          # NEW — Camera capture UI component
├── hooks/
│   └── useCameraCapture.ts        # NEW — Capture state machine + compression + storage
├── utils/
│   └── imageCompression.ts        # NEW — Compression wrapper with config
├── pages/
│   └── RecordPage.tsx             # MODIFIED — Integrate CameraCapture below voice recorder
└── i18n/locales/
    ├── ar.json                    # MODIFIED — Add camera.* keys
    └── en.json                    # MODIFIED — Add camera.* keys
```

**Structure Decision**: Frontend-only module. All new files go under existing `src/` directories following established patterns (PascalCase components, camelCase hooks/utils). No backend changes. No new Dexie tables — uses existing `LocalExpense.image_blob` field.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
