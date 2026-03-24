# 001 — Testing: Frontend PWA Shell & i18n Scaffold

Test strategy, file inventory, commands, and results for the Frontend PWA Shell module.

## Test Strategy

Three testing layers verify the 7 success criteria (SC-001 through SC-007):

| Layer | Tool | Purpose | Runs Against |
|-------|------|---------|--------------|
| Unit | Vitest + Testing Library | i18n numeral safety, hook logic | jsdom (simulated DOM) |
| Integration | Vitest + Testing Library | Component behavior with providers | jsdom (simulated DOM) |
| E2E | Playwright (Chromium + WebKit) | Offline, language switching, navigation | Production build (`vite preview`) |
| PWA Audit | playwright-lighthouse | Lighthouse PWA score >= 90 | Production build (`vite preview`) |

### Why Two Browsers for E2E?

- **Chromium**: Primary target (Chrome Android, Chrome Desktop)
- **WebKit**: Approximates Safari iOS behavior for RTL rendering and service worker testing

Service workers only activate in production builds. All E2E tests run against `npm run preview` (port 4173), not `npm run dev`.

## Commands

```bash
# Unit + Integration tests (watch mode)
npm test

# Unit + Integration tests (single run with coverage)
npm run test:ci

# E2E tests (builds first, then runs against preview server)
npm run test:e2e

# Type checking (no emit)
npm run typecheck

# Linting
npm run lint
```

## Test File Inventory

### Unit Tests

| File | Task | Tests | Status |
|------|------|-------|--------|
| `tests/unit/i18n.test.ts` | T038 | Numeral formatting: Arabic locale produces Western 0-9 only, English locale produces Western, Date formatting with Arabic, currency (EGP) formatting — verifies SC-004 / FR-009 triple-layer defense | Not created |
| `tests/unit/useLanguage.test.ts` | T039 | Hook: default `'ar'` with empty localStorage, `setLanguage('en')` updates state + localStorage + document attrs, pre-set localStorage restoration, invalid value fallback to `'ar'`, invalid `setLanguage` call rejected | Not created |

### Integration Tests

| File | Task | Tests | Status |
|------|------|-------|--------|
| `tests/integration/LanguageSwitcher.test.tsx` | T040 | Component: initial render shows "English", click toggles to "العربية", click changes `document.dir` rtl->ltr, double-click returns to original, 44x44px tap target classes present | Not created |

### E2E Tests

| File | Task | Tests | Status |
|------|------|-------|--------|
| `tests/e2e/offline.spec.ts` | T041 | Offline: load page, wait for SW ready, go offline, reload — header/nav visible, navigate between routes, restore network — verifies SC-005 | Not created |
| `tests/e2e/i18n.spec.ts` | T042 | i18n: verify initial dir="rtl" lang="ar", click switcher, verify dir="ltr" lang="en" within 300ms, verify English labels, click again to restore Arabic, scan page for Arabic-Indic numerals (zero matches) — verifies SC-004 / FR-007 / FR-008 / FR-009 | Not created |
| `tests/e2e/pwa-audit.spec.ts` | T043 | PWA: Lighthouse audit with `playAudit({ thresholds: { pwa: 90 } })` — verifies SC-001 | Not created |

### Setup Files

| File | Task | Purpose | Status |
|------|------|---------|--------|
| `tests/setup.ts` | T010 | Imports `@testing-library/jest-dom` for custom DOM matchers | Created |

## Directory Structure

```
tests/
  setup.ts                              # Vitest setup (created)
  unit/                                  # Not created yet
    i18n.test.ts                         # T038 — numeral formatting
    useLanguage.test.ts                  # T039 — language hook
  integration/                           # Not created yet
    LanguageSwitcher.test.tsx             # T040 — language switcher component
  e2e/                                   # Not created yet
    offline.spec.ts                      # T041 — offline access
    i18n.spec.ts                         # T042 — language switching E2E
    pwa-audit.spec.ts                    # T043 — Lighthouse PWA audit
```

## Success Criteria Coverage Map

| SC | Criterion | Unit | Integration | E2E |
|----|-----------|------|-------------|-----|
| SC-001 | Lighthouse PWA >= 90 | | | `pwa-audit.spec.ts` |
| SC-002 | First load < 3s (3G) | | | Manual / Lighthouse |
| SC-003 | Cached load < 1s | | | Manual / Lighthouse |
| SC-004 | Language switch < 300ms | `i18n.test.ts` | `LanguageSwitcher.test.tsx` | `i18n.spec.ts` |
| SC-005 | 100% offline access | | | `offline.spec.ts` |
| SC-006 | Tap targets >= 44x44px | | `LanguageSwitcher.test.tsx` | Manual (T049) |
| SC-007 | Browser support | | | Chromium + WebKit projects |

## Current Results (Phase 1)

Phase 1 has no application logic or components to test. Only configuration and setup are in place.

### TypeScript Strict Mode

```
> tsc --noEmit
(clean — no errors)
```

### ESLint

```
> eslint src/
(clean — no errors or warnings)
```

### Build

```
> tsc -b && vite build
  5 precache entries (177.60 KiB)
  Build time: ~600ms
  Total precache: 177.60 KiB (budget: < 2MB)
```

### Vitest

No unit/integration tests exist yet (created in Phase 7, T038-T040). The test runner is configured and ready:
- Config: `vite.config.ts` → `test` block
- Setup: `tests/setup.ts` imports `@testing-library/jest-dom`
- Include pattern: `tests/unit/**/*.test.{ts,tsx}`, `tests/integration/**/*.test.{ts,tsx}`

### Playwright

No E2E tests exist yet (created in Phase 7, T041-T043). The runner is configured:
- Config: `playwright.config.ts`
- Test dir: `tests/e2e/`
- Web server: builds + previews before running
- Projects: Chromium, WebKit

## Key Testing Patterns

### Numeral Safety Testing (T038)

The most critical test. Arabic-Indic numerals (٠-٩) must never appear. The regex `/[٠-٩]/` scans all formatted output:

```typescript
// Expected test pattern
const formatted = i18n.format(12345, 'number', 'ar');
expect(formatted).not.toMatch(/[٠-٩]/);  // No Arabic-Indic digits
expect(formatted).toMatch(/[0-9]/);       // Western digits present
```

### Offline Testing (T041)

Playwright's `context.setOffline(true)` simulates airplane mode after SW activation:

```typescript
// Expected test pattern
await page.goto('/');
await page.evaluate(() => navigator.serviceWorker.ready);
await context.setOffline(true);
await page.reload();
await expect(page.locator('header')).toBeVisible();
```

### Language Switch Timing (T042)

Performance timestamps measure switch latency against the 300ms target:

```typescript
// Expected test pattern
const start = Date.now();
await page.click('[data-testid="lang-switcher"]');
await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
expect(Date.now() - start).toBeLessThan(300);
```

## Manual Verification Tasks

These are performed during Phase 8 (Polish) and cannot be fully automated:

| Task | Description | Status |
|------|-------------|--------|
| T034 | Offline functionality end-to-end (DevTools walkthrough) | Not started |
| T037 | Standalone mode on real device / emulator | Not started |
| T045 | Unsupported browser fallback (Firefox) | Not started |
| T046 | Cache/storage cleared recovery | Not started |
| T047 | Quickstart.md setup instructions validation | Not started |
| T048 | Precache size budget verification (< 2MB) | Passing (177.60 KiB) |
| T049 | 44x44px tap target verification (Chrome DevTools) | Not started |

## Notes

- Playwright browsers must be installed before E2E tests: `npx playwright install`
- `playwright-lighthouse` requires Chromium launched with `--remote-debugging-port=9222`
- Service worker only works in production builds — never test SW behavior against `npm run dev`
- iOS testing requires physical device or Apple Simulator; document untested scenarios if unavailable
