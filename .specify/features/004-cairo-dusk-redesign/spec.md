# Feature Specification: Cairo Dusk Frontend Redesign

**Feature ID**: 004
**Branch**: feat/004-cairo-dusk-redesign
**Created**: 2026-05-09
**Status**: Planned
**Source design**: `stitch_voice_field_expense_tracker.zip` → `cairo_dusk` (14 reference screens + DESIGN.md)

---

## Clarifications

### Session 2026-05-11

- Q: Should the `cat-*` category hex values in `data-model.md` §1.4 be treated as final and locked for Phase 1, or provisional and subject to review before the phase merges? → A: Lock as-is — implement exactly the hex values in `data-model.md`; any tuning is a follow-up commit post-Phase 1 merge.
- Q: How should "visually unchanged" be verified for un-migrated pages before the Phase 1 PR merges? → A: Manual browser check — developer confirms Login, Home, and Expenses pages look unchanged in both RTL (Arabic) and LTR (English) before merging; no automated snapshot tooling required.
- Q: What is the Latin text fallback if IBM Plex Sans fails to load? → A: Keep Inter as Latin fallback — Inter `@font-face` remains in `base.css` (moved from `index.css`) until Phase 6 removes it; font-family fallback chain is `"IBM Plex Sans", Inter, system-ui, sans-serif` for Latin.
- Q: Which WCAG conformance level applies to body text in Phase 1 components? → A: WCAG AA — 4.5:1 minimum for body text, 3:1 for large text and UI components; 7:1 applies only to the primary reading surface (`on-surface` on `surface`).
- Q: Should `BottomNav` import React Router `Link` directly or accept a polymorphic `as` prop? → A: Polymorphic `as` prop — `BottomNav` (and all primitives) must remain router-agnostic; callers pass `as={Link}` from React Router.

---

## Summary

Re-skin the entire Pillars Voice Ops frontend (employee PWA + admin dashboard) to the **Cairo Dusk** "Field-tough / Modern Brutalist" design system shipped in the Stitch zip. This is a **visual-only** redesign — no backend changes, no API changes, no data-model changes, no routing changes, no behavioral changes. Every existing feature, page, hook, service, store, and translation key continues to work exactly as today.

The 14 reference HTML screens are **inspiration only** (they hardcode Tailwind via CDN, inline styling, and don't use our i18n / Dexie / contexts). We extract from them: the design tokens, component anatomy, layout rhythm, and category-accent treatment — and apply those to our existing React components.

---

## Goals

1. Adopt the Cairo Dusk token palette, type scale, spacing, radius, and elevation rules across the app.
2. Modularize CSS: token layer, component primitives, page-level styles — no duplicated values, no inline color hex.
3. Preserve every current behavior, route, state machine, contract, and translation key.
4. Keep RTL/LTR logical-property discipline (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`).
5. Keep accessibility: 44×44 px tap targets, 7:1 contrast on primary text, focus-visible rings.
6. Keep offline-first: self-hosted fonts (add IBM Plex Sans woff2), no CDN at runtime.

## Non-Goals

- No new pages, routes, endpoints, DB columns, or features.
- No copy/translation changes beyond purely cosmetic ones (e.g. uppercase label-md as a CSS rule, not new strings).
- No replacement of Tailwind, Vite, react-i18next, Dexie, or any constitutional dependency.
- No light-mode rework in this feature — Cairo Dusk is dark-first; light mode keeps the existing palette and is revisited later if needed.

---

## Source Inventory (14 reference screens)

| # | File | Maps to current page |
|---|------|----------------------|
| 1 | `cairo_dusk_1` | `LoginPage` (`/login`) |
| 2 | `cairo_dusk_2` | `HomePage` (`/`) |
| 3 | `cairo_dusk_3` | `RecordPage` (`/record`) |
| 4 | `cairo_dusk_4` | `ReviewPage` (`/review`) |
| 5 | `cairo_dusk_5` | `OnboardingOverlay` slide 1 (record by voice) |
| 6 | `cairo_dusk_6` | `ExpensesPage` (`/expenses`) |
| 7 | `cairo_dusk_7` | `OnboardingOverlay` slide 2 (review & confirm) |
| 8 | `cairo_dusk_8` | `OnboardingOverlay` slide 3 (works offline) |
| 9 | `cairo_dusk_9` | `AdminApp` dashboard landing |
| 10 | `cairo_dusk_10` | Admin → Employees |
| 11 | `cairo_dusk_11` | Admin → AI Usage |
| 12 | `cairo_dusk_12` | Admin → Glossary |
| 13 | `cairo_dusk_13` | Admin → System Health |
| 14 | `cairo_dusk_14` | Admin → Security / Audit Log |

There is **no design** for: `ForgotPasswordPage`, `SetupPasswordPage`, `ResetPasswordPage`, `SettingsPage`, `BiometricEnrollPrompt`, admin sub-pages not listed above (Config, Corrections, Integration Keys, Expense detail). For these we extrapolate from the existing component primitives (Phase 1) so the look stays consistent — no design improvisation beyond reusing tokens + primitives.

---

## Constraints (must hold across every phase)

- **No functional change.** Every test in `backend/tests/` and `src/**/*.test.*` must keep passing without modification, except for assertions tied to specific class names or hex values (those may be adjusted, but never removed).
- **i18n fidelity.** Zero hardcoded user-facing strings introduced. Every `t()` key currently used continues to exist.
- **Token discipline.** Hex values appear only in the Tailwind theme config and the token CSS layer. Components reference semantic classes (`bg-surface-container`, `text-on-surface-variant`, `border-outline-variant`) — never raw hex.
- **Logical properties only.** No `pl-*`, `pr-*`, `ml-*`, `mr-*`, `text-left`, `text-right`. The reference HTMLs do use physical properties — those must be translated to logical ones during port.
- **Numerals.** `numberingSystem: 'latn'` and `ar-u-nu-latn` locale are unchanged. Arabic-Indic digits never appear.
- **Touch targets ≥ 44×44 px.** The DESIGN.md says 48 px standard — we adopt 48 px and treat 44 px as a hard floor.
- **WCAG AA contrast minimum.** Body text must meet 4.5:1; large text and UI components must meet 3:1. The primary reading surface (`on-surface` on `surface`) targets 7:1. AAA is not required for secondary/container role pairs.
- **Offline.** Add `IBMPlexSans-{latin,arabic}.woff2` self-hosted in `public/fonts/`. No CDN at runtime, even if reference HTML uses Google Fonts.
- **RTL parity.** Every screen verified in both `dir="rtl"` (Arabic) and `dir="ltr"` (English).

---

## Phasing

The redesign is split into **6 sequential phases**, each with its own spec under `phases/`. Phases are dependency-ordered: 1 must merge before 2, etc. Each phase ships independently, end-to-end functional, and visually consistent within its scope.

| Phase | Scope | Spec |
|------:|-------|------|
| 1 | Design tokens, CSS architecture, shared primitives (Button, Card, Input, Chip, Badge, AppHeader, BottomNav). No page changes yet. | `phases/phase-1-foundation.md` |
| 2 | Auth surfaces: `LoginPage`, `ForgotPasswordPage`, `SetupPasswordPage`, `ResetPasswordPage`, `BiometricEnrollPrompt`. | `phases/phase-2-auth.md` |
| 3 | Employee main shell + content pages: `HomePage`, `ExpensesPage`, `RecordPage`, `ReviewPage`, `SettingsPage`. | `phases/phase-3-employee-app.md` |
| 4 | `OnboardingOverlay` (3 slides), category-accent system, status-pill system. | `phases/phase-4-onboarding.md` |
| 5 | Admin shell: `AdminLayout`, `AdminSidebar`, topbar, dashboard landing, shared admin primitives (`AdminTable`, `AdminCard`, `AdminBadge`). | `phases/phase-5-admin-shell.md` |
| 6 | Admin pages: Employees, AI Usage, Glossary, System Health, Security/Audit, plus extrapolated screens (Config, Corrections, Integration Keys, Expense Detail). | `phases/phase-6-admin-pages.md` |

Each phase's spec contains: in-scope files, out-of-scope files, design references, component-by-component port notes, acceptance checklist, and a "do not change" list (functionality, contracts, tests).

---

## Acceptance Criteria (whole feature)

- [ ] All 14 reference screens have a corresponding live route in dark mode that reads as the same design (allowing for token-level deviations documented in each phase).
- [ ] No hex codes outside the token layer (grep audit in CI or pre-merge checklist).
- [ ] No `pl-*`/`pr-*`/`ml-*`/`mr-*` regression (lint or grep audit).
- [ ] Backend test suite passes unchanged.
- [ ] Frontend test suite passes; assertions on classnames/colors updated only where mechanically required.
- [ ] Lighthouse a11y ≥ 95 on `/`, `/record`, `/review`, `/expenses`, `/admin`.
- [ ] Smoke tests against production pass after deploy.
- [ ] Manual RTL+LTR walkthrough sign-off on each phase's listed pages.

---

## Risks & Mitigations

- **Risk**: Token rename breaks Tailwind class lookups across many files. **Mitigation**: introduce new tokens additively in Phase 1; migrate page-by-page in later phases; remove old tokens in a final cleanup at end of Phase 6.
- **Risk**: Reference HTMLs use `pl-*`/`pr-*`. **Mitigation**: Phase 1 spec includes a translation table physical→logical; reviewers reject any PR re-introducing physical props.
- **Risk**: Admin tables in reference are desktop-only. **Mitigation**: Phase 5 spec defines mobile-card fallback for ≤ 768 px (already an existing pattern in `AdminTable`).
- **Risk**: Reference HTML loads fonts from Google CDN. **Mitigation**: Phase 1 ships self-hosted IBM Plex Sans; CSP/offline rule blocks the CDN.

---

## Out of Scope (explicit)

- Light mode redesign.
- Animation system overhaul beyond what's in the reference.
- Admin Config, Corrections, Integration Keys, and Expense Detail pages get token-aligned styling but no bespoke design pass beyond reusing primitives.
- Replacing existing icon set.
