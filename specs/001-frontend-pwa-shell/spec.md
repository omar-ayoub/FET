# Feature Specification: Frontend PWA Shell & i18n Scaffold

**Feature Branch**: `001-frontend-pwa-shell`
**Created**: 2026-03-23
**Status**: Draft
**Input**: User description: "Frontend PWA Shell & i18n Scaffold — Create the foundational React 18+ PWA using Vite 6.x with vite-plugin-pwa v1.0+, TypeScript strict mode, and Tailwind CSS 3.x with RTL plugin. Must include: PWA manifest, service worker caching, bilingual i18n (Arabic/English), RTL/LTR layout switching, mobile-first base layout with 44px tap targets and iOS safe-area handling. All numerals must be Western (0-9). Module 1 of 11 in the Pillars Voice Ops project."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - App Loads on Mobile Device (Priority: P1)

A field employee in Egypt opens the app URL on their mobile phone for the first time. The app loads quickly, displays the shell interface in Arabic (right-to-left layout) by default, and prompts to install as a standalone app.

**Why this priority**: Without a loadable, installable app shell, no subsequent features (voice capture, expense review, sync) can be delivered. This is the foundation of the entire product.

**Independent Test**: Can be fully tested by visiting the app URL on Chrome Android or Safari iOS — the shell loads, displays Arabic text, and the browser offers an "Add to Home Screen" prompt.

**Acceptance Scenarios**:

1. **Given** a user opens the app URL on Chrome Android for the first time, **When** the page finishes loading, **Then** the app shell displays in Arabic with right-to-left layout and all interactive elements are at least 44px in tap target size.
2. **Given** a user opens the app URL on Safari iOS 16.4+, **When** the page finishes loading, **Then** the browser offers the option to add the app to the home screen, and the app respects the device's safe-area insets (notch/home indicator).
3. **Given** a user opens the app on Chrome Desktop, **When** the page finishes loading, **Then** the app shell renders correctly in Arabic with right-to-left layout and the browser offers a PWA install prompt.

---

### User Story 2 - Language Switching Between Arabic and English (Priority: P1)

A field employee who prefers English (or needs to show the app to a non-Arabic-speaking colleague) switches the app language from Arabic to English. The entire UI flips from right-to-left to left-to-right, all labels and messages change to English, and all numeric values remain in Western numerals (0-9).

**Why this priority**: Bilingual support is a core constitutional requirement (Principle IV). The language switcher and RTL/LTR dynamic toggling are foundational — every future module depends on the i18n framework being in place.

**Independent Test**: Can be fully tested by tapping the language switcher and verifying all visible text changes language and the layout direction flips.

**Acceptance Scenarios**:

1. **Given** the app is displaying in Arabic (RTL), **When** the user taps the language switcher and selects English, **Then** the page layout switches to left-to-right, all UI labels and messages display in English, and the change takes effect immediately without a page reload.
2. **Given** the app is displaying in English (LTR), **When** the user taps the language switcher and selects Arabic, **Then** the page layout switches to right-to-left, all UI labels and messages display in Arabic, and numeric values remain in Western numerals (0-9).
3. **Given** the user has switched to English, **When** they close and reopen the app, **Then** the app remembers the language preference and loads in English (LTR).

---

### User Story 3 - Offline App Shell Access (Priority: P1)

A field employee who has previously loaded the app loses network connectivity (e.g., enters a building basement or enables airplane mode). The app shell continues to function — displaying the UI framework, language switcher, and navigation — even though no data operations are possible yet.

**Why this priority**: Offline-first is the project's non-negotiable Principle I. The service worker must cache the entire app shell so all future modules inherit offline capability from day one.

**Independent Test**: Can be fully tested by loading the app once with network, then enabling airplane mode and reloading — the app shell must appear and remain interactive.

**Acceptance Scenarios**:

1. **Given** the user has visited the app at least once with network connectivity, **When** the device goes into airplane mode and the user reopens/reloads the app, **Then** the full app shell loads from cache including all UI elements, styles, and the language switcher.
2. **Given** the app is loaded offline, **When** the user switches languages using the language switcher, **Then** the language and layout direction change works correctly without network connectivity.
3. **Given** the app is loaded offline on Safari iOS, **When** the user interacts with the app shell, **Then** all cached assets load correctly and no "you are offline" browser error page appears.

---

### User Story 4 - Standalone PWA Experience (Priority: P2)

A field employee installs the app to their home screen and launches it. The app opens in standalone mode (no browser chrome), with the correct theme color and app icon, feeling like a native mobile app.

**Why this priority**: Standalone mode improves usability for field workers who use the app daily — removing browser chrome maximizes screen real estate on mobile devices and reduces confusion with browser controls.

**Independent Test**: Can be tested by installing the app to home screen on Android or iOS and launching it — it should open without browser address bar or navigation.

**Acceptance Scenarios**:

1. **Given** the user has installed the PWA to their home screen, **When** they tap the app icon to launch it, **Then** the app opens in standalone mode without browser address bar or navigation controls.
2. **Given** the app is running in standalone mode, **When** the user views the app switcher (recent apps), **Then** the app appears with its own icon and name, distinct from the browser.

---

### Edge Cases

- What happens when the user's device language is set to Arabic but they manually select English in the app? The app language preference must override device language settings.
- What happens when the user clears their browser cache/storage? The app must re-cache all shell assets on the next visit with network connectivity, and language preference resets to the default (Arabic).
- What happens when the user visits on an unsupported browser (e.g., Firefox Android)? The app should still render correctly as a standard web page, even if PWA install features are unavailable.
- What happens when the service worker update is available? The user must receive the updated app shell on the next visit without manual intervention.
- What happens when iOS restricts service worker storage (e.g., after 7 days without use in Safari)? On next visit with network, the app must re-cache all shell assets transparently.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST load as a Progressive Web App with a valid manifest that enables "Add to Home Screen" prompts on supported browsers.
- **FR-002**: The app MUST open in standalone display mode (no browser chrome) when launched from the home screen.
- **FR-003**: The app MUST include properly sized icons and a theme color defined in the manifest for a branded appearance in the app switcher and splash screen.
- **FR-004**: The service worker MUST cache all app shell assets (HTML, CSS, JavaScript, fonts, icons) so the app loads fully offline after the first visit.
- **FR-005**: The app MUST default to Arabic language with right-to-left (RTL) layout on first load.
- **FR-006**: The app MUST provide a language switcher component that allows the user to toggle between Arabic and English at any time.
- **FR-007**: When Arabic is selected, the layout MUST be right-to-left (RTL). When English is selected, the layout MUST be left-to-right (LTR). The switch MUST happen dynamically without a page reload.
- **FR-008**: All UI labels, button text, and user-facing messages MUST be available in both Arabic and English.
- **FR-009**: All numeric values displayed anywhere in the app MUST use Western numerals (0-9) only. Arabic-Indic numerals (٠١٢٣٤٥٦٧٨٩) MUST NOT appear anywhere.
- **FR-010**: The user's language preference MUST be persisted locally so it survives app restarts.
- **FR-011**: All interactive elements (buttons, links, toggles, inputs) MUST have a minimum tap target size of 44×44 pixels to ensure mobile usability.
- **FR-012**: The app layout MUST handle iOS safe-area insets (notch at top, home indicator at bottom) so no content is obscured on modern iPhones.
- **FR-013**: The app MUST include a proper viewport meta tag that prevents unwanted zoom and sets the viewport to device width.
- **FR-014**: The app MUST render correctly on Chrome Android, Safari iOS 16.4+, and Chrome Desktop.
- **FR-015**: The language switcher and all shell UI elements MUST function when the device is offline, provided the app was previously loaded with network.

### Key Entities

- **Language Preference**: The user's selected language (Arabic or English), persisted locally on the device. Determines layout direction and UI text.
- **App Shell**: The collection of static assets (structure, styles, scripts, icons) that form the application's visual framework. Cached locally for offline access.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The app scores 90 or above on the Lighthouse PWA audit when tested on Chrome.
- **SC-002**: The app shell loads in under 3 seconds on a simulated 3G connection on first visit.
- **SC-003**: The app shell loads in under 1 second from cache on repeat visits (offline or online).
- **SC-004**: Language switching between Arabic and English completes in under 300 milliseconds with no visible flicker or layout jump.
- **SC-005**: 100% of the app shell is accessible in airplane mode after one prior visit with network — no broken elements, missing styles, or error screens.
- **SC-006**: All interactive elements pass the 44px minimum tap target size requirement when audited on mobile viewports.
- **SC-007**: The app renders correctly (no layout breaks, overlapping text, or clipped content) on Chrome Android, Safari iOS 16.4+, and Chrome Desktop.

## Assumptions

- This is Module 1 (Project Scaffolding) of the Pillars Voice Ops project. No backend, authentication, data capture, or sync features are included in this scope.
- The app shell will contain placeholder navigation and content areas that future modules will populate (e.g., expense list, voice recorder, review form).
- Arabic translations will use Modern Standard Arabic for UI labels; Egyptian Arabic dialect is relevant only for future voice input (Module 3+).
- The PWA theme color and icon designs are assumed to follow a simple brand-consistent default. Specific brand assets (logo, color palette) will use reasonable defaults if not provided.
- Service worker update strategy follows a "stale-while-revalidate" approach — the user gets the cached version immediately and receives updates on the next visit. No user prompt is needed for updates in this module.
- iOS Safari's known limitations with service workers (e.g., storage eviction after ~7 days of inactivity) are accepted for v1.0. The app handles this gracefully by re-caching on next network visit.
