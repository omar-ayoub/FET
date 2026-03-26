# Implementation Plan: Dexie.js Offline Store

**Branch**: `004-dexie-offline-store` | **Date**: 2026-03-26 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/004-dexie-offline-store/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Implement a complete client-side IndexedDB database using Dexie.js v4.x with dexie-react-hooks for the Pillars Voice Ops PWA. This module provides three local tables (expenses, corrections, entityGlossary), a status state machine with enforced transitions, reactive query hooks via `useLiveQuery`, UUID v4 generation, Blob storage for audio/image attachments, and a 30-day auto-purge mechanism for synced expenses. The module is entirely frontend — no backend dependency.

## Technical Context

**Language/Version**: TypeScript strict mode (React 18+, Vite 6.x+)
**Primary Dependencies**: Dexie.js v4.x, dexie-react-hooks, uuid (v4 generation)
**Storage**: IndexedDB via Dexie.js — 3 tables (expenses, corrections, entityGlossary)
**Testing**: Vitest (unit tests for service layer, state machine, auto-purge); fake-indexeddb for in-memory IndexedDB simulation
**Target Platform**: Chrome (Android), Safari (iOS 16.4+), Chrome (Desktop) — all support IndexedDB
**Project Type**: Frontend PWA module (extends existing React app shell)
**Performance Goals**: All CRUD operations < 100ms; reactive hooks reflect changes < 1s; blobs up to 10MB (audio) / 5MB (image)
**Constraints**: Must work 100% offline; no network calls; storage managed by browser quota (surface errors on quota exceeded)
**Scale/Scope**: Single-user per device; hundreds of expenses locally; 30-day retention for synced records

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Relevant? | Status | Notes |
|-----------|-----------|--------|-------|
| I. Offline-First (NON-NEGOTIABLE) | ✅ YES | **PASS** | Entire module is client-side IndexedDB — zero network dependency. Device-generated UUIDs. |
| II. Human-in-the-Loop | ⬜ No | N/A | This module is data layer only — no AI output auto-commit. Review UX is Module 9. |
| III. Self-Learning AI | ⬜ Partial | **PASS** | Corrections table schema supports the learning loop. Correction capture logic is Module 9. |
| IV. Bilingual Arabic/English UX | ⬜ No | N/A | No UI components in this module — data layer only. |
| V. Audio Format Safety (NON-NEGOTIABLE) | ✅ YES | **PASS** | `audio_mime_type` field stored alongside audio blob per constitution requirement. |
| VI. Idempotent Sync & UUID | ✅ YES | **PASS** | `device_uuid` (UUID v4 string) as primary key. Matches PostgreSQL `device_uuid` unique constraint. |
| VII. PIN Auth Security | ✅ YES | **PASS** | `employee_id` auto-associated from authenticated session (AuthContext) on expense creation. |
| VIII. Strict Tech Stack | ✅ YES | **PASS** | Dexie.js v4.x + dexie-react-hooks + TypeScript strict — all constitutional requirements met. |

**Gate result: PASS** — No violations. No complexity tracking entries needed.

## Project Structure

### Documentation (this feature)

```text
specs/004-dexie-offline-store/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── database-schema.md    # Dexie table definitions and indexes
│   ├── service-layer.md      # Data access service API
│   └── react-hooks.md        # Reactive hook signatures
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
src/
├── db/
│   ├── database.ts          # Dexie instance, version declarations, table types
│   ├── expenses.ts          # Expense repository (CRUD + status transitions)
│   ├── corrections.ts       # Correction repository (CRUD + sync flag)
│   ├── glossary.ts          # Glossary repository (CRUD + usage count)
│   ├── purge.ts             # Auto-purge logic for synced expenses > 30 days
│   ├── status-machine.ts    # Status transition validator (state machine)
│   ├── types.ts             # TypeScript interfaces (LocalExpense, LocalCorrection, etc.)
│   └── index.ts             # Re-exports
├── hooks/
│   ├── useExpenses.ts       # Reactive expense queries (useLiveQuery)
│   ├── useCorrections.ts    # Reactive correction queries
│   ├── useGlossary.ts       # Reactive glossary queries
│   └── usePendingSyncCount.ts  # Pending sync count hook
├── contexts/
│   └── AuthContext.tsx      # (existing — provides employee.id for expense association)
└── services/
    └── ...                  # (existing)
```

**Structure Decision**: Extends the existing `src/` frontend structure. New `src/db/` directory contains all Dexie database logic (singleton instance, repositories, types). New hooks in `src/hooks/` wrap `useLiveQuery` for reactive component integration. No backend changes — this is a frontend-only module.

## Complexity Tracking

> No violations detected — table empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
