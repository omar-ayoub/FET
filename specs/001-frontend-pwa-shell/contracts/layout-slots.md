# Contract: Base Layout Slots

**Module**: 001-frontend-pwa-shell
**Status**: Draft
**Date**: 2026-03-23
**Audience**: All modules that render UI within the app shell

---

## Purpose

This contract defines the `BaseLayout` component's slot structure -- the fixed regions of the app shell that all modules must render their content within. Module 1 builds the layout frame; future modules inject their content into the designated areas.

---

## Layout Anatomy

```
+--------------------------------------------------+
|  [safe-area-top padding]                         |
+--------------------------------------------------+
|  HEADER (App Bar)                                |
|  ┌──────────────────────────────────────────┐    |
|  │  App Title          Language Switcher     │    |
|  └──────────────────────────────────────────┘    |
+--------------------------------------------------+
|                                                  |
|  MAIN CONTENT AREA                               |
|                                                  |
|  (scrollable, full remaining height)             |
|                                                  |
|  Future modules render here:                     |
|  - Module 2: Expense list / capture form         |
|  - Module 3: Voice recorder                      |
|  - Module 8: Dashboard                           |
|                                                  |
+--------------------------------------------------+
|  BOTTOM NAVIGATION                               |
|  ┌──────────────────────────────────────────┐    |
|  │  Home  |  Expenses  |  Record  | Settings │    |
|  └──────────────────────────────────────────┘    |
|  [safe-area-bottom padding]                      |
+--------------------------------------------------+
```

---

## Slot Definitions

### 1. Header (App Bar)

**Location**: Fixed to the top of the viewport, below the safe-area inset.

| Property | Value |
|----------|-------|
| **Height** | 56px (fixed) |
| **Position** | `sticky` at top (stays visible during scroll) |
| **Background** | Theme primary color (opaque, not transparent) |
| **Z-index** | Above main content, below modals (`z-40`) |

**Contents** (Module 1):

| Element | Position | Details |
|---------|----------|---------|
| App Title | Start side (right in RTL, left in LTR) | Displays `t('common.appName')`. Truncates with ellipsis if needed. |
| Language Switcher | End side (left in RTL, right in LTR) | Toggle button or dropdown. Minimum tap target 44x44px. Displays the target language name (e.g., shows "English" when current language is Arabic). |

**Extension Rules for Future Modules**:

- Future modules may add action icons to the header (e.g., a sync status indicator). These are added to the end side, before the language switcher.
- The language switcher must always remain the rightmost (LTR) or leftmost (RTL) element in the header.
- Maximum of 3 action icons in the header to prevent crowding on small screens.

---

### 2. Main Content Area

**Location**: Between the header and bottom navigation. Fills all remaining vertical space.

| Property | Value |
|----------|-------|
| **Height** | `calc(100vh - 56px - 64px - safe-area-insets)` (fills between header and bottom nav) |
| **Overflow** | `overflow-y: auto` (vertical scrolling) |
| **Padding** | `16px` horizontal, `16px` top, `16px` bottom (minimum) |
| **Background** | Neutral background color (light gray or white) |

**Contents** (Module 1):

- A placeholder welcome screen or empty state indicating the app shell loaded successfully.
- This area is effectively a `<main>` element that acts as the React Router `<Outlet />` for page-level components.

**Extension Rules for Future Modules**:

- Each route/page component renders inside this area. The `BaseLayout` wraps the router outlet.
- Page components must not set their own `position: fixed` or `position: sticky` elements that overlap the header or bottom nav. If a page needs a sticky sub-header (e.g., filter bar), it must be sticky within the scrollable main area, not relative to the viewport.
- Page components should not add their own horizontal padding beyond the base 16px -- the layout provides consistent margins.
- Pull-to-refresh or infinite scroll behaviors (future modules) operate within this area's scroll container.

---

### 3. Bottom Navigation

**Location**: Fixed to the bottom of the viewport, above the safe-area inset.

| Property | Value |
|----------|-------|
| **Height** | 64px (fixed, excluding safe-area padding) |
| **Position** | `fixed` at bottom |
| **Background** | Surface color (opaque, with subtle top border or shadow) |
| **Z-index** | Above main content, below modals (`z-40`) |

**Contents** (Module 1):

| Tab | Icon | Label | Route | Active in Module 1? |
|-----|------|-------|-------|---------------------|
| Home | Home icon | `t('nav.home')` | `/` | Yes (shows placeholder) |
| Expenses | List/receipt icon | `t('nav.expenses')` | `/expenses` | No (placeholder route) |
| Record | Microphone icon | `t('nav.record')` | `/record` | No (placeholder route) |
| Settings | Gear icon | `t('nav.settings')` | `/settings` | No (placeholder route) |

**Tab Item Requirements**:

- Each tab item must have a **minimum tap target of 44x44px**.
- Tabs are evenly distributed across the full width of the navigation bar.
- Active tab is visually distinguished (e.g., different color, filled icon vs. outlined icon).
- Each tab includes both an icon and a text label. Icon-only tabs are not permitted (accessibility requirement).
- Labels use translation keys, not hardcoded text.

**Extension Rules for Future Modules**:

- The tab list is defined in the `BaseLayout` and is not dynamically extensible at runtime. Adding or removing tabs requires modifying the `BaseLayout` component and updating the nav translation keys.
- Maximum of **5 tabs** in the bottom navigation to maintain usability on small screens.
- Tab routes must be top-level routes. Nested views within a tab (e.g., expense detail) navigate within the main content area while keeping the tab active.

---

## Safe-Area Inset Handling

The layout must account for device-specific safe areas (iPhone notch, home indicator, Android display cutouts).

### Implementation

```css
/* Applied to the root layout container */
padding-top: env(safe-area-inset-top);
padding-bottom: env(safe-area-inset-bottom);
padding-left: env(safe-area-inset-left);
padding-right: env(safe-area-inset-right);
```

The viewport meta tag must include `viewport-fit=cover`:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

### Rules

- The **header** receives `padding-top` equal to `env(safe-area-inset-top)` so app bar content is not hidden behind the status bar or notch.
- The **bottom navigation** receives `padding-bottom` equal to `env(safe-area-inset-bottom)` so tab items are not obscured by the home indicator.
- The **main content area** does not need additional safe-area padding -- the header and bottom nav absorb the insets.
- Left and right safe-area insets are applied to the root container to handle landscape orientation and devices with side cutouts.

---

## Minimum Tap Target Rule

All interactive elements within the layout must meet the **44x44px minimum tap target** requirement (per Apple HIG and WCAG 2.5.8).

| Element | Minimum Size | Notes |
|---------|-------------|-------|
| Language switcher button | 44x44px | In the header |
| Bottom nav tab items | 44x44px | Each tab's tappable area, including icon and label |
| Any future action icons in header | 44x44px | Added by future modules |
| Any buttons in main content | 44x44px | Responsibility of the page component |

If the visual design of an element is smaller than 44x44px (e.g., a small icon), the **tappable area** (via padding or a transparent hit area) must still be at least 44x44px.

---

## RTL/LTR Switching Behavior

The `BaseLayout` automatically mirrors for right-to-left and left-to-right layouts. This is achieved via the Tailwind CSS RTL plugin and the `dir` attribute on `<html>`.

### What Mirrors Automatically

| Element | LTR | RTL |
|---------|-----|-----|
| Header: App title position | Left-aligned | Right-aligned |
| Header: Language switcher position | Right side | Left side |
| Main content: Text alignment | Left-aligned | Right-aligned |
| Main content: Padding/margins | Standard | Mirrored |
| Bottom nav: Tab order | Left-to-right | Right-to-left |
| Scroll direction | Standard | Standard (vertical scroll does not change) |
| Icons with directional meaning (arrows, back) | Point left/right as appropriate | Mirrored (back arrow points right in RTL) |

### What Does NOT Mirror

- **Non-directional icons** (home, microphone, gear): These remain the same in both directions.
- **Numeric values**: Always displayed left-to-right with Western numerals, even in RTL context.
- **Media content** (images, charts): Not mirrored unless explicitly directional.

### Tailwind RTL Usage

Use Tailwind's RTL-aware utilities with the `rtl:` and `ltr:` prefixes:

```tsx
// Margin that adapts to text direction
<div className="ms-4">  {/* margin-inline-start: 1rem */}
<div className="me-4">  {/* margin-inline-end: 1rem */}

// Padding that adapts to text direction
<div className="ps-4">  {/* padding-inline-start: 1rem */}
<div className="pe-4">  {/* padding-inline-end: 1rem */}

// Directional overrides when automatic mirroring is insufficient
<div className="ltr:pl-4 rtl:pr-4">
```

Prefer CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) over physical properties (`ml-`, `mr-`, `pl-`, `pr-`, `left`, `right`) in all layout and spacing. Physical properties should only be used when an element must not mirror (e.g., a fixed-position overlay anchored to a physical screen edge).

---

## BaseLayout Component Interface

```tsx
// src/components/BaseLayout.tsx

interface BaseLayoutProps {
  children: React.ReactNode;  // Rendered in the main content area (router outlet)
}

function BaseLayout({ children }: BaseLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />           {/* Fixed 56px app bar */}
      <main className="flex-1 overflow-y-auto p-4">
        {children}          {/* Page content from router */}
      </main>
      <BottomNav />         {/* Fixed 64px bottom navigation */}
    </div>
  );
}
```

This is the structural contract. The exact Tailwind classes, colors, and visual styling are implementation details not governed by this contract. The contract governs:

1. The three-slot structure (header, main, bottom nav).
2. The fixed dimensions (56px header, 64px bottom nav).
3. Safe-area inset handling.
4. Minimum tap targets (44x44px).
5. RTL/LTR automatic mirroring via logical properties and `dir` attribute.
