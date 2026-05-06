<!--
SYNC IMPACT REPORT
==================
Version change: 1.0.0 → 1.1.0
Modified principles: P5 (tech stack — new libraries), P7 (auth model — PIN → email/password + WebAuthn)
Added sections: none
Removed sections: none
Templates updated: none
Follow-up TODOs:
  - Update CLAUDE.md Module 3 description once feature 002 is merged to main
  - Update CLAUDE.md auth endpoints table (POST /auth/login body, POST /admin/auth/login body)
  - Update CLAUDE.md database schema employees row description after migration 006
  - Update CLAUDE.md create_admin CLI command (--pin → --email)
  - Update CLAUDE.md production accounts table (remove PIN column)
-->

# Pillars Voice Ops — Project Constitution

**Version**: 1.1.0
**Ratification Date**: 2026-05-03
**Last Amended**: 2026-05-04
**Status**: Active

---

## Purpose

This constitution defines the non-negotiable principles, architectural constraints, and governance
rules for the **Pillars Voice Ops** project. All contributors, AI agents, and automated tools MUST
treat this document as the authoritative source of truth for decisions that affect project
structure, code quality, user experience, and system behavior.

---

## Project Identity

**Name**: Pillars Voice Ops
**Type**: Bilingual offline-first Progressive Web App (PWA)
**Primary Domain**: Field expense capture via voice input for event coordinators in Egypt
**Languages**: Arabic (RTL default) and English
**Target Users**: Non-technical event coordinators operating outdoors on basic Android/iOS devices

---

## Principles

### Principle 1 — Offline-First Data Integrity

All user-generated data (expenses, corrections, glossary updates) MUST be persisted to IndexedDB
(Dexie.js) before any network operation is attempted. Network availability MUST NEVER be a
precondition for data capture. The sync service operates opportunistically when online and MUST
handle conflicts without data loss.

**Rationale**: Field coordinators work in areas with unreliable connectivity. Data loss is
unacceptable. Trust in the tool depends entirely on the guarantee that a recorded expense is
never lost regardless of network state.

### Principle 2 — Voice-First, Zero-Learning-Curve UX

The primary interaction mode is hold-to-record voice. Every UI decision MUST prioritize speed and
obviousness over feature richness. Touch targets MUST be at minimum 44×44 px (48×48 px preferred).
Primary actions MUST be reachable with one thumb. Cognitive load MUST be minimized — no modals
stacked, no multi-step confirmations for common actions.

**Rationale**: Users have zero technical background and operate under time pressure (thousands of
expenses per day, outdoors, often in moving vehicles). WhatsApp-grade simplicity is the benchmark.

### Principle 3 — Bilingual RTL Correctness

All user-visible strings MUST be served via `t()` from react-i18next. Hardcoded strings are
forbidden. Layout MUST use Tailwind CSS logical properties exclusively (`ps-*`, `pe-*`, `ms-*`,
`me-*`, `text-start`, `text-end`). Physical directional utilities (`pl-*`, `pr-*`, `ml-*`, `mr-*`,
`text-left`, `text-right`) are forbidden. Arabic-Indic numerals (٠-٩) MUST NEVER appear in the
UI — enforce `numberingSystem: 'latn'` everywhere numbers are formatted.

**Rationale**: Arabic is the default language (RTL). Physical property usage silently breaks RTL
layouts. Arabic-Indic numerals cause confusion for users accustomed to Western numerals in
financial contexts.

### Principle 4 — AI as Assistive, Not Authoritative

The AI pipeline (transcription + extraction) pre-fills the review form but MUST NOT auto-submit
or skip the human review step. Every AI-produced field is editable. User corrections MUST be
captured and synced back to improve future prompts. The system MUST degrade gracefully when the
AI pipeline is unavailable — the user can still manually enter data.

**Rationale**: AI errors in financial records are costly. The human review step is the trust
anchor. Continuous correction capture enables progressive improvement without retraining.

### Principle 5 — Constitutional Tech Stack

The following technology choices are fixed and MUST NOT be substituted without a formal
constitution amendment (MAJOR version bump):

| Layer | Required Technology |
|---|---|
| Frontend framework | React 18+, functional components and hooks only |
| Build tool | Vite 6.x+ |
| Type system | TypeScript strict mode |
| Styling | Tailwind CSS 4.x via `@tailwindcss/vite`, CSS-first config with `@theme` |
| PWA | vite-plugin-pwa v1.0+ with Workbox `generateSW`, `registerType: 'autoUpdate'` |
| i18n | react-i18next |
| Offline store | Dexie.js v4 with `useLiveQuery` |
| Backend framework | FastAPI 0.130+ async |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy 2.0+ (`Mapped[]` / `mapped_column()` — legacy `Column()` is forbidden) |
| Migrations | Alembic async |
| Config | Pydantic V2 `BaseSettings` (V1 is forbidden) |
| AI models | gpt-4o-mini-transcribe + gpt-4o-mini |
| Audio processing | ffmpeg via `asyncio.create_subprocess_exec` |
| Containerization | Docker Compose |
| Logging | structlog (structured JSON) |
| Password hashing | `passlib[bcrypt]` |
| Biometric auth (backend) | `py-webauthn >= 2.1.0` |
| Biometric auth (frontend) | `@simplewebauthn/browser ^10.0.0` |
| Email delivery | `fastapi-mail >= 1.4.0` (SMTP; provider-agnostic) |

**Rationale**: Stack consistency eliminates integration surprises, reduces onboarding time,
and ensures every contributor operates with the same mental model.

### Principle 6 — Layered Architecture and Import Discipline

Backend code MUST follow strict layer ordering: routers → services → repositories → models.
Reverse imports are forbidden (a repository MUST NEVER import a router; a service MUST NEVER
import a router). Frontend code MUST NOT contain business logic in page components — logic
belongs in hooks and services.

**Rationale**: Layered architecture prevents circular dependencies, makes testing straightforward,
and keeps components replaceable without cascading changes.

### Principle 7 — Security by Default

*(Amended 2026-05-04 — feature 002: PIN auth replaced with email/password + WebAuthn)*

Authentication MUST use company email address + bcrypt-hashed password + JWT sessions for all
account types (employees and admins share the same login flow; role is determined server-side).
Passwords MUST be a minimum of 8 characters; no maximum below 128. Passwords are set by the
user via a one-time email link — admins MUST NOT set passwords on behalf of users.

Biometric login (WebAuthn / Passkeys via `py-webauthn` + `@simplewebauthn/browser`) is an
optional fast-login path available on devices with hardware authenticators. Biometric credentials
MUST be stored in the device secure enclave; the server stores only an opaque credential ID and
public key. Biometric MUST degrade gracefully (silent hide) on devices without hardware support.
Biometric credentials MUST be revoked automatically on password reset and account deactivation.

Account lockout MUST trigger after 10 consecutive failed password attempts per account. Locked
accounts are unlocked only through the forgot-password flow or an admin-triggered reset. Biometric
failures MUST NOT count toward the lockout counter.

Password setup and reset tokens MUST be opaque random values (`secrets.token_urlsafe(32)`)
stored as SHA-256 hashes only — the raw token is transmitted via email and NEVER stored.
Setup tokens expire after 72 hours; reset tokens expire after 1 hour. Only one active token per
account per token type is permitted at any time.

Rate limiting MUST be applied at the IP level for all auth endpoints (existing `rate_limit_attempts`
table + slowapi). All admin actions MUST be recorded in the audit log. Environment secrets
(API keys, DB passwords, JWT signing key, SMTP credentials) MUST NEVER be committed to version
control.

**Rationale**: PIN-based auth does not suit a business context — PINs carry no identity, are
easily shared, and are not tied to the employee's business identity. Email + password provides
a verifiable, private identity. WebAuthn adds device-bound biometric convenience without
compromising security, as biometric data never leaves the device. Defense-in-depth via both
IP-level and account-level rate limiting prevents brute-force attacks from distributed sources.

### Principle 8 — Sunlight-Readable Accessible UI

Contrast ratio MUST meet or exceed 7:1 for all text. Dark mode MUST be supported for indoor
use. iOS safe-area insets (`env(safe-area-inset-*)`) with `viewport-fit=cover` MUST be applied.
All fonts MUST be self-hosted (no CDN dependencies) to support offline use.

**Rationale**: Coordinators work outdoors in direct sunlight on varying devices. Accessibility is
a functional requirement, not a nicety.

### Principle 9 — Runtime Configurability Without Deploys

Feature flags, AI prompts, category lists, sync parameters, and recording limits MUST be
configurable via the `app_config` table and exposed through `GET /api/config/client`. No
operational parameter that a non-engineer admin would reasonably need to tune SHOULD require
a code deployment to change.

**Rationale**: The ops team needs to adjust AI prompts, add expense categories, or change
recording limits without developer involvement. Runtime configuration keeps the ops cycle fast.

### Principle 10 — Progressive AI Improvement

Every user correction to an AI-extracted field MUST be persisted in the `corrections` table with
both the original AI value and the human-supplied correction. The corrections data MUST be
surfaced in the admin dashboard for prompt engineering review. The glossary system MUST be used
for vendor name disambiguation and MUST be maintainable by admins without code changes.

**Rationale**: The AI pipeline improves only if corrections are captured systematically. The
glossary prevents the same disambiguation errors from recurring indefinitely.

---

## Governance

### Amendment Procedure

1. Any contributor may propose a constitution amendment by opening a pull request that modifies
   this file and bumps the version according to the versioning policy below.
2. Amendments to Principles 5 (Tech Stack) require explicit rationale for why the substitution
   is necessary and an assessment of migration cost.
3. The `LAST_AMENDED` date MUST be updated to the merge date of the amendment PR.
4. All dependent template files in `.specify/templates/` MUST be reviewed and updated in the
   same PR as a constitution amendment.

### Versioning Policy

| Change type | Version bump |
|---|---|
| Principle removal or incompatible redefinition | MAJOR (X.0.0) |
| New principle or materially expanded guidance | MINOR (X.Y.0) |
| Clarifications, wording, typo fixes | PATCH (X.Y.Z) |

### Compliance Review

- Every spec, plan, and task generated by the speckit workflow MUST reference the principles
  that constrain its scope.
- AI agents assisting with implementation MUST check this constitution before proposing
  architectural decisions that could conflict with Principles 5 or 6.
- Any PR that introduces a hardcoded string, a physical Tailwind property, or a legacy
  SQLAlchemy `Column()` is non-compliant and MUST be rejected.

---

## Deferred Items

None.
