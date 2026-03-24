# Research: Frontend PWA Shell & i18n Scaffold

**Feature**: 001-frontend-pwa-shell
**Date**: 2026-03-23
**Status**: Complete

---

## Table of Contents

1. [vite-plugin-pwa Configuration for Offline App Shell](#1-vite-plugin-pwa-configuration-for-offline-app-shell)
2. [Tailwind CSS RTL/LTR Dynamic Switching](#2-tailwind-css-rtlltr-dynamic-switching)
3. [react-i18next Arabic Numeral Prevention](#3-react-i18next-arabic-numeral-prevention)
4. [iOS Safari Service Worker Limitations](#4-ios-safari-service-worker-limitations)
5. [iOS Safe-Area Inset Handling](#5-ios-safe-area-inset-handling)
6. [Testing Strategy](#6-testing-strategy)

---

### 1. vite-plugin-pwa Configuration for Offline App Shell

**Decision**: Use `generateSW` strategy with Workbox precaching for all shell assets, combined with `navigateFallback` to `index.html`. Use `registerType: 'autoUpdate'` for transparent service worker updates.

**Rationale**: The `generateSW` strategy is the correct choice for this project because:

- The app shell has no custom service worker logic requirements in Module 1. All we need is: precache every built asset, serve them offline, and fall back to `index.html` for SPA navigation. `generateSW` does exactly this with zero custom service worker code.
- Workbox's precaching automatically generates revision hashes for every file in the build output, ensuring cache busting on deployments. Every asset in the Vite build output (`dist/`) gets a content-hash filename (e.g., `assets/index-abc123.js`), and Workbox catalogs them all into the precache manifest.
- `navigateFallback: 'index.html'` ensures that any navigation request (e.g., deep links, refreshes) serves the cached `index.html`, which is essential for SPA routing to work offline.
- `registerType: 'autoUpdate'` means the new service worker activates immediately without prompting the user, matching the spec's requirement: "the user must receive the updated app shell on the next visit without manual intervention."

The recommended configuration:

```typescript
// vite.config.ts
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],  // exclude API routes if added later
      },
      manifest: {
        name: 'Pillars Voice Ops',
        short_name: 'Pillars',
        display: 'standalone',
        start_url: '/',
        theme_color: '#...',
        background_color: '#...',
        icons: [/* 192x192, 512x512, maskable */],
      },
      devOptions: {
        enabled: true,  // enable SW in dev for testing
      },
    }),
  ],
});
```

Key configuration details:
- `globPatterns` must be extended beyond the default `**/*.{js,css,html}` to include fonts (`woff`, `woff2`), icons (`ico`, `png`, `svg`), and any other static assets. Missing font files from the precache is a common cause of broken offline rendering.
- Self-hosted fonts are strongly preferred over CDN fonts. If fonts are loaded from a CDN, they require `runtimeCaching` entries with a `CacheFirst` strategy, which adds complexity. Self-hosting keeps everything in the precache manifest automatically.
- The `devOptions.enabled: true` flag enables the service worker during `vite dev`, which is critical for testing offline behavior during development.

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| `injectManifest` strategy | Requires writing a custom service worker file with `self.__WB_MANIFEST` injection point. Necessary only when custom logic is needed (e.g., background sync, custom fetch handlers, push notifications). Module 1 has no such requirements. Can be migrated to later if Modules 3+ need custom SW logic for audio caching or sync. |
| Runtime caching only (no precaching) | Would not guarantee full offline after first visit. Runtime caching (`NetworkFirst`, `StaleWhileRevalidate`) only caches resources as they are requested, meaning unvisited routes or lazy-loaded chunks might not be cached. Precaching ensures 100% of the shell is available offline after the first visit -- a hard requirement (FR-004, SC-005). |
| `registerType: 'prompt'` | Would require building a UI to prompt users to accept updates. The spec says updates should be transparent. `autoUpdate` + `skipWaiting` is simpler and correct for Module 1. |
| Workbox `NetworkFirst` for HTML | Some guides recommend `NetworkFirst` for the HTML document to get fresh content when online. For an SPA with a single `index.html`, this is unnecessary -- the JS bundle handles all routing, and `autoUpdate` ensures the shell gets refreshed. Precaching the HTML is simpler and faster. |

**Key Implementation Notes**:
- The Vite build output already uses content-hashed filenames for JS/CSS, so Workbox's revision tracking is mostly a formality for those files. But `index.html` and other non-hashed files rely on Workbox-generated revision hashes.
- The `globPatterns` value is applied to the `dist/` directory after build. Verify the pattern matches all needed files by inspecting the generated `sw.js` precache manifest.
- For future modules that add API data caching, `runtimeCaching` entries can be added alongside precaching without changing the strategy.
- The service worker registration script is automatically injected by the plugin into the built HTML. No manual registration code is needed.

---

### 2. Tailwind CSS RTL/LTR Dynamic Switching

**Decision**: Use Tailwind CSS 3.3+'s built-in logical property utilities (`ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*`, `end-*`) as the primary approach, supplemented by the `tailwindcss-rtl` plugin only if additional logical utilities beyond what Tailwind provides are needed. Set `dir` attribute on the `<html>` element dynamically via react-i18next's language change handler.

**Rationale**: Tailwind CSS 3.3+ introduced native support for CSS logical properties that automatically respect the document's `dir` attribute:

- **Logical padding**: `ps-4` (padding-inline-start) and `pe-4` (padding-inline-end) replace `pl-4`/`pr-4`. These automatically flip in RTL.
- **Logical margin**: `ms-4` (margin-inline-start) and `me-4` (margin-inline-end) replace `ml-4`/`mr-4`.
- **Logical positioning**: `start-0` and `end-0` replace `left-0`/`right-0`.
- **Logical borders**: `border-s-2` and `border-e-2` replace `border-l-2`/`border-r-2`.
- **Logical rounding**: `rounded-ss-lg`, `rounded-se-lg`, `rounded-es-lg`, `rounded-ee-lg` for individual corners.
- **Logical inset**: `inset-inline-start`, `inset-inline-end`.

This is the correct approach because:

1. Logical properties are a CSS standard. They work at the browser level -- when the `dir` attribute on `<html>` changes from `ltr` to `rtl`, every logical property automatically flips. No JavaScript re-rendering needed.
2. Writing code once with logical properties is less error-prone than writing `rtl:pr-4 ltr:pl-4` variants (which double the number of utility classes and are easy to miss).
3. Tailwind's `rtl:` and `ltr:` variants should only be used for the rare cases where logical properties do not apply (e.g., an icon that needs to be flipped, or a CSS transform that needs to be mirrored).

Dynamic switching mechanism:

```typescript
// When language changes via react-i18next:
i18n.on('languageChanged', (lng) => {
  const dir = lng === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dir = dir;
  document.documentElement.lang = lng;
});
```

This is all that is needed. No page reload, no React re-render of the layout -- CSS logical properties respond to the `dir` attribute change instantly.

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| `tailwindcss-rtl` plugin (20lives/tailwindcss-rtl) | This plugin was created *before* Tailwind 3.3 added native logical property support. It provides utilities like `ps-*`, `pe-*`, `ms-*`, `me-*` -- but these are now built into Tailwind 3.3+. The plugin is redundant for Tailwind 3.3+ projects. It also has not been updated for Tailwind 4.x compatibility, raising maintenance concerns. **Verdict**: Do not install. Use Tailwind's built-in logical utilities instead. |
| `tailwindcss-vanilla-rtl` plugin | Replaces *all* directional utilities with logical equivalents automatically (e.g., `pl-4` becomes `padding-inline-start`). This is aggressive and can cause confusion -- developers writing `pl-4` expect physical left padding, not logical start padding. Explicit `ps-4`/`pe-4` is clearer. |
| Tailwind `rtl:` / `ltr:` variants exclusively | Available since Tailwind 3.3, but extremely verbose: every directional utility needs two variants (`rtl:pr-4 ltr:pl-4`). Easy to miss one, leading to broken layouts. Logical properties achieve the same result with a single class. Reserve `rtl:`/`ltr:` for edge cases only. |
| `tailwindcss-flip` plugin | Automatically flips all directional utilities when `dir="rtl"`. Convenient but opaque -- hard to debug when specific elements need different behavior in RTL vs LTR. Logical properties are more explicit and predictable. |
| CSS `direction` property instead of `dir` attribute | The `dir` HTML attribute is preferred over the CSS `direction` property because it affects the HTML layout algorithm (e.g., table column order, form element alignment) in addition to CSS. The CSS property only affects visual rendering. |

**Key Implementation Notes**:
- **Coding discipline required**: All developers must use `ps-*`/`pe-*`/`ms-*`/`me-*` instead of `pl-*`/`pr-*`/`ml-*`/`mr-*` for any directionally-sensitive spacing. An ESLint rule or Tailwind plugin can enforce this (e.g., warn on `pl-`, `pr-`, `ml-`, `mr-` usage).
- **`space-x-*` and `divide-x-*`**: These utilities use `margin-left` under the hood and do NOT use logical properties in Tailwind 3.x. For RTL-safe spacing between flex children, use `gap-*` instead, or apply `space-x-reverse` when `dir="rtl"`. This is a known gap.
- **Flexbox `flex-row`**: Flexbox inherently respects the `dir` attribute. A `flex-row` container will lay out children left-to-right in LTR and right-to-left in RTL. No changes needed.
- **Icons and directional imagery**: Some icons (arrows, chevrons, back buttons) need to flip in RTL. Use `rtl:rotate-180` or `rtl:scale-x-[-1]` for these cases.
- **Text alignment**: Use `text-start` and `text-end` instead of `text-left` and `text-right`.
- **Scroll position**: Horizontal scroll containers may need `rtl:` variant handling. Test thoroughly.

---

### 3. react-i18next Arabic Numeral Prevention

**Decision**: Force Western numerals (0-9) globally through three layers: (1) use the Unicode locale extension `ar-u-nu-latn` as the i18next locale identifier for Arabic, (2) override i18next's `interpolation.format` function to force `numberingSystem: 'latn'` on all `Intl.NumberFormat` calls, and (3) add a global CSS `font-variant-numeric` rule as a defense-in-depth measure.

**Rationale**: This is a critical requirement (FR-009: "Arabic-Indic numerals MUST NOT appear anywhere"). The risk is high because the default behavior of `Intl.NumberFormat('ar')` and `Intl.NumberFormat('ar-EG')` varies by browser and OS:

- **Chrome/V8**: `new Intl.NumberFormat('ar-EG').format(123)` produces `١٢٣` (Arabic-Indic numerals) by default.
- **Safari/JSC**: Same behavior -- Arabic-Indic numerals by default for `ar` and `ar-EG` locales.
- **Firefox/SpiderMonkey**: Same.

The Unicode extension `-u-nu-latn` forces the Latin numbering system:

```javascript
new Intl.NumberFormat('ar-u-nu-latn').format(123456)
// Output: "123,456" (Western numerals, Arabic digit grouping)

new Intl.NumberFormat('ar-EG-u-nu-latn').format(123456)
// Output: "123,456" (Western numerals)
```

This is the standards-compliant way to force a numbering system. All modern browsers support the `-u-nu-` Unicode extension (BCP 47 / Unicode CLDR).

Implementation approach:

```typescript
// i18n.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

i18n.use(initReactI18next).init({
  lng: 'ar',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
    // Override the format function to force Western numerals
    format: (value, format, lng) => {
      if (typeof value === 'number') {
        // Force latn numbering system regardless of locale
        const locale = lng === 'ar' ? 'ar-u-nu-latn' : lng;
        if (format === 'currency') {
          return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: 'EGP',
            numberingSystem: 'latn',
          }).format(value);
        }
        return new Intl.NumberFormat(locale, {
          numberingSystem: 'latn',
        }).format(value);
      }
      if (value instanceof Date) {
        const locale = lng === 'ar' ? 'ar-u-nu-latn' : lng;
        return new Intl.DateTimeFormat(locale).format(value);
      }
      return String(value);
    },
  },
  resources: {
    ar: { translation: { /* ... */ } },
    en: { translation: { /* ... */ } },
  },
});
```

Defense-in-depth CSS layer:

```css
/* Force Western numerals at the CSS level as well */
* {
  font-variant-numeric: normal;
}
```

Note: `font-variant-numeric: normal` does not by itself prevent Arabic-Indic numerals -- that is a Unicode/locale concern, not a font concern. But some Arabic web fonts include Arabic-Indic numeral glyphs as defaults, and this CSS rule prevents font-level numeral substitution.

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| Using `ar-EG` locale without `-u-nu-latn` | `Intl.NumberFormat('ar-EG')` produces Arabic-Indic numerals (`١٢٣`) by default in all major browsers. Completely fails the FR-009 requirement. |
| Post-processing string replacement (regex `[٠-٩]` to `[0-9]`) | Fragile and error-prone. Would need to be applied to every rendered string. Easy to miss edge cases (e.g., numbers inside translated strings, numbers from third-party components). Does not address the root cause. |
| Setting `numberingSystem: 'latn'` only in the `Intl.NumberFormat` options object | Works, but only protects numbers formatted through `Intl.NumberFormat`. Does not protect numbers that appear through `t()` interpolation without explicit formatting. The format function override catches everything. |
| Using the i18next ICU format plugin | ICU message format provides `{count, number}` syntax which delegates to `Intl.NumberFormat`. Still needs the locale to specify `latn` numbering. Does not solve the problem on its own and adds a dependency. |
| Relying on i18next's built-in `{{value, number}}` format | This delegates to `Intl.NumberFormat` with the current locale. Without the `-u-nu-latn` extension, it produces Arabic-Indic numerals for `ar` locale. |

**Key Implementation Notes**:
- **All three layers are important**: (1) locale identifier with `-u-nu-latn`, (2) format function override with `numberingSystem: 'latn'`, (3) CSS defense. Belt and suspenders approach for a hard requirement.
- **Date formatting also affected**: `Intl.DateTimeFormat('ar-EG')` will produce Arabic-Indic numerals in dates (e.g., `٢٠٢٦/٣/٢٣`). The same `-u-nu-latn` extension or `numberingSystem: 'latn'` option must be applied to date formatting.
- **Testing is critical**: Write a unit test that formats numbers (0-9, 10, 100, 1000, negative, decimal) through the i18next `t()` function with Arabic locale and asserts that the output contains only Western numeral characters (`/^[^٠-٩]+$/`).
- **Third-party component risk**: Any third-party UI components that format numbers internally (e.g., data tables, charts) may not use i18next and could produce Arabic-Indic numerals. These need individual attention.
- **Literal numbers in translations**: Numbers hardcoded in translation JSON files (e.g., `"step_1": "الخطوة 1"`) are safe -- they are literal strings, not formatted through `Intl`.

---

### 4. iOS Safari Service Worker Limitations

**Decision**: Accept iOS Safari's service worker limitations as constraints, design the app to handle cache eviction gracefully (transparent re-caching), avoid reliance on Background Sync API, and use `navigator.storage.persist()` as a best-effort eviction defense.

**Rationale**: iOS Safari has several well-documented service worker limitations that directly impact this project. These are platform constraints, not bugs, and cannot be worked around -- only accommodated.

#### 4a. Storage Eviction After Inactivity

**Current behavior (iOS 17+/Safari 17+)**:
- Safari applies a "least-recently-used" eviction policy. If the device is under storage pressure, cached data from less-frequently-visited origins gets deleted first.
- The old 7-day hard eviction cap (introduced in iOS 13.4) has been relaxed in Safari 17+. Data is no longer automatically purged after exactly 7 days of inactivity, but the LRU policy means infrequently-used PWAs are still first in line for eviction when the device needs space.
- Safari 17+ supports `navigator.storage.persist()`, which requests "persistent" storage mode that is protected from automatic eviction. However, Safari grants this only if the user has granted notification permission to the origin, or if the PWA is added to the Home Screen. For a Home Screen PWA, this is achievable.
- Storage quota in Safari 17+: up to 60% of total disk space per origin (up from the previous ~50MB effective limit). This is generous for an app shell.

**Mitigation strategy**:
1. Call `navigator.storage.persist()` early in the app lifecycle. If granted, cached data is protected from LRU eviction.
2. Design the service worker with `registerType: 'autoUpdate'` so that if the cache is evicted, the next visit with network transparently re-caches everything.
3. Keep the app shell small (target < 2MB total precache) to minimize re-download time after eviction.
4. Show no error screen if cache is missing -- the service worker registration will simply re-fetch and re-cache on the next network visit.

#### 4b. Background Sync API Absence

**Current status (as of Safari 18.4 / iOS 18.x)**:
- The Background Sync API is **not supported** in Safari. There is no indication from Apple that it will be added.
- The Periodic Background Sync API is also not supported.
- This means the app cannot queue offline actions and replay them when connectivity returns using the standard Background Sync API.

**Impact on this project**: Module 1 (app shell) has no data sync requirements, so this is not an immediate blocker. Future modules (expense sync, voice upload) will need an alternative approach:
- Use IndexedDB to queue pending operations.
- Replay the queue on `online` event or on app foreground (via `visibilitychange` event).
- This is a manual implementation of what Background Sync provides natively on Android/Chrome.

#### 4c. Standalone PWA Mode Gotchas

**Known issues**:
- **EU restriction**: As of iOS 17.4, Apple removed standalone PWA support in EU countries under the Digital Markets Act. PWAs open in Safari tabs in the EU, losing standalone mode, push notifications, and dedicated app-switcher entry. This project targets Egypt (non-EU), so this restriction does not apply directly but should be noted for any future EU deployment.
- **No `beforeinstallprompt` event**: Safari does not fire the `beforeinstallprompt` event. Users must manually use Share > Add to Home Screen. The app cannot programmatically trigger an install prompt.
- **Session/state loss**: When a standalone PWA is terminated by iOS (backgrounded for too long, memory pressure), the next launch starts a fresh session. `sessionStorage` is lost. `localStorage` and IndexedDB persist (subject to eviction policy above).
- **OAuth and external links**: Links that navigate away from the PWA's scope open in Safari, not in the standalone PWA. Returning to the PWA does not maintain navigation state. OAuth flows that redirect externally are problematic -- use popup-based or same-origin auth flows.
- **No Web App Manifest link capture**: iOS does not support `"capture_links": "existing-client-navigate"` or similar manifest fields. Deep links always open in Safari, not in the installed PWA.
- **Push notifications**: Supported since iOS 16.4 for Home Screen PWAs (outside EU). Requires explicit user permission. Works via the Web Push API (not proprietary APNs).

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| Wrapping in Capacitor/Cordova for iOS | Adds significant complexity (native build pipeline, App Store submission, Xcode dependency). The project's architecture is PWA-first. Capacitor can be evaluated in later modules if iOS limitations become blocking for audio/sync features. |
| Ignoring iOS limitations | Unacceptable -- the spec requires Safari iOS 16.4+ support (FR-014). Must design for these constraints from the start. |
| Using a PWA-to-native wrapper (e.g., PWABuilder) | Same downsides as Capacitor, plus less control. The underlying WebView still has the same Safari limitations. |

**Key Implementation Notes**:
- Call `navigator.storage.persist()` after the service worker registers successfully. Log the result but do not block on it.
- Test the eviction scenario: load the app on an iOS device, wait 7+ days without opening it, then reopen. Verify the app re-caches transparently.
- For the Home Screen install experience, provide a custom "Add to Home Screen" instruction banner for Safari users (since there is no `beforeinstallprompt`).
- Test standalone mode on a physical iOS device. The iOS Simulator does not fully replicate standalone PWA behavior.

---

### 5. iOS Safe-Area Inset Handling

**Decision**: Use the `viewport-fit=cover` meta tag combined with custom Tailwind CSS utilities that reference `env(safe-area-inset-*)` CSS environment variables. Extend `tailwind.config.ts` with custom spacing/padding values for safe-area insets rather than installing a third-party plugin.

**Rationale**: Modern iPhones have two areas that can obscure content:
1. **Top**: The notch (iPhone X through 14) or Dynamic Island (iPhone 14 Pro+, 15+, 16+) intrudes into the status bar area.
2. **Bottom**: The Home Indicator bar (all Face ID iPhones, all iPads without a Home button) occupies ~34px at the bottom of the screen.

CSS environment variables `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`, `env(safe-area-inset-left)`, and `env(safe-area-inset-right)` provide the exact pixel values for each edge. These only have non-zero values when:
1. The `<meta name="viewport">` tag includes `viewport-fit=cover`.
2. The device actually has insets (e.g., notched iPhones in portrait, or any device in landscape).

Required meta tag:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

Tailwind configuration:

```typescript
// tailwind.config.ts
export default {
  theme: {
    extend: {
      padding: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      margin: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      height: {
        'screen-safe': 'calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom))',
      },
      minHeight: {
        'screen-safe': 'calc(100vh - env(safe-area-inset-top) - env(safe-area-inset-bottom))',
      },
      inset: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      },
    },
  },
};
```

Usage in components:

```html
<!-- App shell layout -->
<div class="pt-safe-top pb-safe-bottom ps-safe-left pe-safe-right min-h-screen-safe">
  <!-- Header: sits below the notch -->
  <header class="sticky top-safe-top ...">...</header>

  <!-- Content area -->
  <main class="flex-1 ...">...</main>

  <!-- Bottom nav: sits above the Home Indicator -->
  <nav class="fixed bottom-0 pb-safe-bottom ...">...</nav>
</div>
```

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| `tailwindcss-safe-area` plugin (mvllow) | A well-maintained plugin that provides `p-safe`, `m-safe`, `pt-safe` etc. utilities. However, it adds a dependency for what amounts to ~15 lines of Tailwind config extension. The custom config approach is simpler, has no dependency, and is more transparent. If the project grows to need many safe-area utilities, reconsidering the plugin is reasonable. |
| `@ban12/tailwindcss-safe-area` plugin | Similar to above but less widely adopted. Same reasoning applies. |
| NativeWind's safe area approach | NativeWind is for React Native. Not applicable to a web PWA. |
| Hardcoded pixel values | Safe area insets vary by device model and orientation (e.g., iPhone SE has 0px top inset, iPhone 15 Pro has 59px). Hardcoding is impossible. `env()` variables are the only correct approach. |
| Using `padding` instead of `viewport-fit=cover` | Without `viewport-fit=cover`, iOS adds its own safe-area padding automatically, but this prevents the app from rendering edge-to-edge (e.g., a colored header that extends behind the status bar). Using `cover` gives the app control over the full screen. |

**Key Implementation Notes**:
- **`viewport-fit=cover` is mandatory**: Without it, `env(safe-area-inset-*)` values are all `0`. This is the most common mistake.
- **Landscape mode**: In landscape on a notched iPhone, `safe-area-inset-left` and `safe-area-inset-right` become non-zero (the notch is on the side). The app must handle this if landscape is supported.
- **Sticky headers**: Use `top-safe-top` (resolving to `top: env(safe-area-inset-top)`) for sticky headers, not `top-0`, to avoid content hiding behind the notch.
- **Fixed bottom navigation**: Always add `pb-safe-bottom` to fixed-bottom elements. Without it, the Home Indicator overlaps tap targets at the bottom of the screen, violating the 44px tap target requirement.
- **Android devices**: `env(safe-area-inset-*)` values are `0` on most Android devices (they handle insets differently). This means the CSS is harmless on Android -- the safe-area padding simply resolves to `0px`.
- **Testing**: Test on physical iOS devices or use Safari's Responsive Design Mode with iPhone models selected. Chrome DevTools device emulation does NOT simulate safe-area insets.

---

### 6. Testing Strategy

**Decision**: Use **Vitest** for unit and integration tests, **Playwright** (Chromium) for E2E and offline/PWA testing, and **playwright-lighthouse** (or `@playwright/test` with Lighthouse CI) for automated Lighthouse PWA audits in CI.

**Rationale**: This stack is the natural fit for a Vite 6.x project:

#### Unit Testing: Vitest

- Vitest shares Vite's transform pipeline and configuration (`vite.config.ts`), eliminating the "works in dev, fails in test" problem that occurs with Jest in Vite projects.
- Native TypeScript support without additional configuration.
- Built-in support for `vi.mock()`, `vi.spyOn()`, coverage via `c8` or `v8`.
- Fast execution with native ESM support.
- For this module, unit tests cover: i18next configuration (numeral formatting assertions), language switching logic, and utility functions.

#### E2E Testing: Playwright

- Playwright is the standard E2E framework for modern web projects. It supports Chromium, Firefox, and WebKit (Safari's engine).
- **Critical for PWA testing**: Playwright can test service worker behavior, including offline mode. The `vite-plugin-pwa` documentation specifically recommends Playwright for in-browser service worker testing.
- Playwright's `context.setOffline(true)` method enables testing offline scenarios programmatically.
- WebKit testing in Playwright approximates Safari behavior (though it is not identical to iOS Safari).

PWA-specific E2E test scenarios:
1. Load the app, verify service worker registers.
2. Set context offline, reload -- verify app shell loads from cache.
3. Switch language while offline -- verify it works.
4. Verify `dir` attribute changes when language is switched.
5. Verify no Arabic-Indic numerals appear anywhere in the rendered DOM.

#### Lighthouse PWA Audit: Automated in CI

Two approaches for automating Lighthouse:

**Option A: `playwright-lighthouse` package** (recommended):
```typescript
import { playAudit } from 'playwright-lighthouse';
import { chromium } from 'playwright';

const browser = await chromium.launch({ args: ['--remote-debugging-port=9222'] });
const page = await browser.newPage();
await page.goto('http://localhost:4173'); // Vite preview server

const result = await playAudit({
  page,
  port: 9222,
  thresholds: { pwa: 90, performance: 80, accessibility: 90 },
});
```

**Option B: Lighthouse CI (`@lhci/cli`)**:
```yaml
# .github/workflows/ci.yml
- name: Lighthouse CI
  run: |
    npm install -g @lhci/cli
    lhci autorun --config=lighthouserc.json
```

Lighthouse CI can be configured with `lighthouserc.json` to assert minimum scores and upload results.

**Recommendation**: Use both. `playwright-lighthouse` for local development feedback (run as a Playwright test), and Lighthouse CI in the GitHub Actions pipeline for gate-keeping PRs against the PWA score threshold (SC-001: Lighthouse PWA score >= 90).

**Alternatives Considered**:

| Alternative | Why Rejected |
|---|---|
| Jest | Does not natively support Vite's transform pipeline. Requires `babel-jest` or `@swc/jest` and manual configuration. Vitest is a drop-in replacement that works with `vite.config.ts` out of the box. |
| Cypress | Excellent for E2E, but does not support multi-browser (no WebKit/Safari engine). Cannot test service workers as effectively as Playwright. Playwright is the industry standard for 2025+. |
| WebdriverIO | More suited to cross-browser testing at scale. Heavier setup. Playwright is simpler and sufficient for this project. |
| Manual Lighthouse audits only | Does not meet the goal of automated CI enforcement. Manual audits are forgotten or skipped. Automation ensures every PR is validated. |
| Testing Library (`@testing-library/react`) | Not rejected -- should be used WITH Vitest for component testing. Provides `render()`, `screen.getByRole()`, etc. for testing React components in a JSDOM environment. Complementary, not an alternative. |

**Key Implementation Notes**:
- **Vitest configuration**: Extend `vite.config.ts` with a `test` block. Use `environment: 'jsdom'` for component tests, `environment: 'node'` for pure logic tests.
- **Playwright requires a built app**: Service worker tests must run against `vite build` + `vite preview`, not `vite dev`. The service worker is only fully functional in production builds.
- **CI pipeline order**: (1) `vite build`, (2) `vite preview` (background), (3) run Playwright E2E tests, (4) run Lighthouse CI against the preview server.
- **Playwright WebKit != iOS Safari**: Playwright's WebKit is desktop WebKit, not the iOS variant. It does not simulate iOS safe-area insets, standalone mode, or iOS-specific service worker eviction. Physical device testing or cloud services (BrowserStack, LambdaTest) are needed for true iOS validation.
- **Coverage**: Configure Vitest with `coverage.provider: 'v8'` and set coverage thresholds in `vitest.config.ts` to enforce minimum coverage on utility functions and i18next configuration.
- **Offline test pattern in Playwright**:
  ```typescript
  test('app shell loads offline', async ({ page, context }) => {
    await page.goto('/');
    await page.waitForEvent('serviceworker');
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('header')).toBeVisible();
  });
  ```

---

## Cross-Cutting Concerns

### Font Loading Strategy

Self-host all fonts (Arabic + Latin) in the `public/fonts/` directory. Include `woff2` format only (universal browser support since 2020+). Add font files to the Workbox `globPatterns` to ensure they are precached. This avoids CDN dependencies for offline support and eliminates FOUT (Flash of Unstyled Text) on cached visits.

### Build Size Budget

Target total precache size under 2MB. This ensures:
- Fast first load on 3G (SC-002: < 3 seconds).
- Fast re-caching after iOS eviction.
- Reasonable storage footprint on iOS.

Monitor with `workbox-build`'s manifest output, which logs total precache size during build.

### Service Worker Update Flow

With `registerType: 'autoUpdate'`:
1. User visits the app. The current service worker serves cached assets.
2. In the background, the browser checks for an updated `sw.js`.
3. If found, the new service worker installs and immediately `skipWaiting()`.
4. On the next navigation (page load or route change), the new service worker takes control.
5. The user gets the updated app shell without any prompt or action.

This matches the spec's "stale-while-revalidate" update model.

---

## Sources

- [vite-plugin-pwa Documentation - Development](https://vite-pwa-org.netlify.app/guide/development)
- [vite-plugin-pwa - injectManifest Guide](https://vite-pwa-org.netlify.app/guide/inject-manifest)
- [vite-plugin-pwa - generateSW Workbox Config](https://vite-pwa-org.netlify.app/workbox/generate-sw)
- [vite-plugin-pwa - Service Worker Precache](https://vite-pwa-org.netlify.app/guide/service-worker-precache)
- [vite-plugin-pwa - Testing Service Worker](https://vite-pwa-org.netlify.app/guide/testing-service-worker)
- [vite-plugin-pwa DeepWiki - Configuration Options](https://deepwiki.com/vite-pwa/vite-plugin-pwa/2-configuration-options)
- [Tailwind CSS RTL Support Discussion #1492](https://github.com/tailwindlabs/tailwindcss/discussions/1492)
- [tailwindcss-rtl npm package](https://www.npmjs.com/package/tailwindcss-rtl)
- [Flowbite - Tailwind CSS RTL](https://flowbite.com/docs/customize/rtl/)
- [i18next - Formatting Documentation](https://www.i18next.com/translation-function/formatting)
- [i18next - Interpolation Documentation](https://www.i18next.com/translation-function/interpolation)
- [MDN - Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [MDN - Intl.NumberFormat Constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat)
- [MDN - Intl.Locale.prototype.numberingSystem](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Locale/numberingSystem)
- [WebKit - Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- [MagicBell - PWA iOS Limitations and Safari Support 2026](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)
- [MobileLoud - Do PWAs Work on iOS? Complete Guide for 2026](https://www.mobiloud.com/blog/progressive-web-apps-ios)
- [Brainhub - PWA on iOS Limitations 2025](https://brainhub.eu/library/pwa-on-ios)
- [Medium - Understanding env() Safe Area Insets in CSS](https://medium.com/@developerr.ayush/understanding-env-safe-area-insets-in-css-from-basics-to-react-and-tailwind-a0b65811a8ab)
- [GitHub - tailwindcss-safe-area plugin](https://github.com/mvllow/tailwindcss-safe-area)
- [Tailwind CSS Safe Area Discussion #12536](https://github.com/tailwindlabs/tailwindcss/discussions/12536)
- [playwright-lighthouse npm package](https://www.npmjs.com/package/playwright-lighthouse)
- [DevToolReviews - Vitest vs Jest vs Playwright 2026](https://www.devtoolreviews.com/reviews/vitest-vs-jest-vs-playwright-2026-comparison)
