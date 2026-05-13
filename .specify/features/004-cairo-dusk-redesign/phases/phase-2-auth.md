# Phase 2 — Auth Surfaces

**Parent**: `../spec.md` (Feature 004)
**Status**: Planned
**Depends on**: Phase 1
**Blocks**: nothing (parallel-safe with later phases)

---

## Goal

Apply Cairo Dusk to every unauthenticated screen and the post-login biometric prompt. **Behavior, validation, error states, lockout copy, JWT issuance, password-reset flow, and WebAuthn flows are untouched.** This is a visual port: every existing call to `useAuth`, `apiClient.post('/auth/...')`, every `t()` key, every navigation outcome must remain bit-identical.

## In Scope

| File | Reference | Notes |
|------|-----------|-------|
| `src/pages/LoginPage.tsx` | `cairo_dusk_1/code.html` | Email + password card, biometric secondary CTA, "Forgot password?" + "الدعم الفني" footer links, lockout banner, success banner, language toggle. |
| `src/pages/ForgotPasswordPage.tsx` | extrapolated from `cairo_dusk_1` | Single-field email form; anti-enumeration "always success" banner preserved verbatim. |
| `src/pages/SetupPasswordPage.tsx` | extrapolated | Token-via-query flow unchanged. Password + confirm fields. Existing strength validator's output rendered via a 3-bar meter (weak / fair / strong) using `cat-other` → `secondary` → `tertiary` tokens; **no new validation rule**. |
| `src/pages/ResetPasswordPage.tsx` | extrapolated | Same component layout as Setup. |
| `src/components/BiometricEnrollPrompt.tsx` | extrapolated | Bottom-sheet modal, ember primary "Enable" + ghost "Not now". Existing WebAuthn detection + enrolment trigger unchanged. |

### LoginPage anatomy (cairo_dusk_1)

```
body                bg-surface, flex column centered, p-margin-mobile md:p-margin-desktop
└─ Top accent       absolute top-0 w-full h-2 bg-ember      ← brand strip
└─ Card             w-full max-w-md bg-surface-container rounded-lg border border-outline-variant
   ├─ Header        bg-primary-container p-lg border-b border-outline-variant, centered
   │  ├─ H1         font-display text-display text-ember           "PILLARS"
   │  ├─ Arabic     text-headline-md text-primary mt-sm            "ركائز"
   │  └─ Subtitle   text-body-md text-on-primary-container          existing i18n key
   └─ Form area     p-lg flex flex-col gap-lg bg-surface-container-low
      ├─ Field      Field primitive — label-lg above, h-14 input,
      │             icon (mail/lock) absolute on logical-start side,
      │             eye toggle on logical-end side for password,
      │             border-outline-variant, focus → 2 px ember border
      ├─ Submit     w-full h-12 bg-ember text-obsidian, label-lg,
      │             icon arrow on logical-end, no rounded-full
      ├─ Divider    flex items-center gap-md → outline-variant h-px / "أو" label-md uppercase tracking-widest
      ├─ Biometric  w-full h-12, transparent bg, 2 px ember border, on-surface text,
      │             fingerprint icon in ember. Visible only when
      │             webauthnAvailable === true (existing logic untouched).
      └─ Footer     flex justify-between → "Forgot password?" + "Support"
                    label-md text-on-surface-variant, underline decoration-outline-variant,
                    hover decoration-ember
└─ Desktop decor    md:flex absolute bottom-margin-mobile, three vertical bars
                    (w-2 h-{8,16,4} bg-on-surface opacity-20)
└─ Build tag        md:block absolute bottom logical-end, font-code text-label-md
                    text-on-surface-variant opacity-30 → `SYS.AUTH.${appVersion}`
                    (read from existing `appVersion` config value; static label only).
```

### Visual rules (apply to all 5 surfaces)

- Page background `bg-surface` (canvas, `#16130c`).
- Top accent strip 8 px ember on LoginPage and ForgotPasswordPage only.
- Form card uses `surface-container-low` with `surface-container` header band.
- Field primitive (Phase 1): sunken `surface-container-highest` input, 2 px ember focus border, label-lg above input, helper/error text below in `text-label-md`.
- Primary CTA: full-width, h-12, `bg-ember text-obsidian`, label-lg semibold.
- Secondary CTA: full-width, h-12, transparent bg, 2 px ember border, `text-on-surface`.
- Ghost CTA (Forgot / Skip): no border, text-only `text-on-surface-variant hover:text-ember`.
- Error state: banner uses `bg-error-container text-on-error-container border border-error` — **never** raw red-on-red.
- Lockout banner: same as error banner; show remaining attempts + reset time copy from existing keys.
- Success banner (post-reset, anti-enumeration): `bg-tertiary-container/40 text-tertiary-fixed border border-tertiary`.
- Language toggle (top logical-end corner): `Button as="button"` `ghost` `sm`, swaps `ar`/`en` via existing handler.

### Password strength meter (SetupPassword / ResetPassword)

- Three 4 px tall bars, gap-1, w-full each.
- States derived from existing validator output (no new rules):
  - 0–1 satisfied → bar 1 = `cat-other`, others = `outline-variant`.
  - 2 satisfied   → bar 1+2 = `secondary`, bar 3 = `outline-variant`.
  - 3+ satisfied  → all bars = `tertiary`.
- Helper text below the meter uses the existing translation keys (`auth.password.requirements.*`).

### BiometricEnrollPrompt anatomy

- Modal portal anchored bottom; `surface-container-low` with `border-t border-outline-variant`.
- Heading `text-headline-md`, body `text-body-md text-on-surface-variant`.
- Primary "Enable biometric login" — ember, `IconStart="fingerprint"`.
- Ghost "Not now" beneath primary; same dismissal handler as today.
- Detection logic (`@simplewebauthn/browser` availability) is unchanged; component just re-skins.

### Tests

- Existing `tests/unit/LoginPage.test.tsx` (and any auth-page tests) keep their **behavioral** assertions. Class-name / hex assertions are updated only where the underlying token name itself changed.
- Add one new test per page: renders `<main>`, has an `<h1>`, and the primary `<form>` has labeled `email` (Login/Forgot) or `password` + `confirm` (Setup/Reset).
- Keep `BiometricEnrollPrompt` test asserting that the WebAuthn-unsupported branch renders nothing.

## Out of Scope

- Any change to `AuthContext`, `apiClient`, `services/authService.ts`, `services/webauthnService.ts`.
- Light-mode tuning.
- Adding new fields, links, or copy strings.
- Re-styling the post-login Home page (Phase 3).

## Do Not Change

- Endpoints `/auth/login`, `/auth/forgot-password`, `/auth/setup-password`, `/auth/reset-password`, `/auth/webauthn/*`.
- Account-lockout window, rate-limit semantics, success/error response shapes.
- Any translation key in `src/i18n/`.
- Existing route paths (`/login`, `/forgot-password`, `/setup-password`, `/reset-password`).

## Acceptance

- [ ] LoginPage matches `cairo_dusk_1` (card layout, header band, ember CTA, eye toggle, biometric secondary, footer links).
- [ ] Forgot / Setup / Reset use the same card pattern and Field primitive.
- [ ] BiometricEnrollPrompt is bottom-anchored, ember primary + ghost dismiss.
- [ ] No `pl-*`/`pr-*`/`ml-*`/`mr-*`/`text-left`/`text-right` introduced (lint:rtl green).
- [ ] No raw hex in any auth-page `.tsx` (lint:hex green).
- [ ] Lockout, error, success, and offline states each show in PR screenshots.
- [ ] RTL (ar) + LTR (en) walkthrough sign-off — verify `dir="rtl"` swaps icon sides correctly via logical properties.
- [ ] Login → biometric prompt → Home navigation unchanged.
- [ ] All existing `tests/unit/Login*`, `tests/unit/Forgot*`, `tests/unit/Reset*`, `tests/unit/Setup*`, `tests/unit/Biometric*` tests pass.
- [ ] Lighthouse a11y ≥ 95 on `/login`.
