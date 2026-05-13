---
name: Pillars Voice Ops — Cairo Dusk
description: Warm-dark, ember-accented design system for a bilingual field expense PWA built for Egyptian event coordinators.
colors:
  ember: "#EC5A2E"
  obsidian: "#161B26"
  linen: "#FBF8F2"
  pistachio: "#89D7A8"
  surface: "#16130c"
  surface-dim: "#16130c"
  surface-bright: "#3d3930"
  surface-container-lowest: "#110e07"
  surface-container-low: "#1e1b14"
  surface-container: "#221f17"
  surface-container-high: "#2d2a21"
  surface-container-highest: "#38342c"
  on-surface: "#e9e2d5"
  on-surface-variant: "#c6c6cc"
  outline: "#909096"
  outline-variant: "#45474c"
  inverse-surface: "#e9e2d5"
  inverse-on-surface: "#343027"
  primary: "#c2c6d5"
  on-primary: "#2b303c"
  primary-container: "#161b26"
  on-primary-container: "#7f8391"
  secondary: "#ffb5a0"
  on-secondary: "#5f1500"
  secondary-container: "#ac2d00"
  on-secondary-container: "#ffc8b9"
  tertiary: "#89d7a8"
  on-tertiary: "#003920"
  tertiary-container: "#002010"
  on-tertiary-container: "#459268"
  error: "#ffb4ab"
  on-error: "#690005"
  error-container: "#93000a"
  on-error-container: "#ffdad6"
  cat-food: "#F59E0B"
  cat-transport: "#3B82F6"
  cat-supplies: "#A78BFA"
  cat-venue: "#EC4899"
  cat-equipment: "#22D3EE"
  cat-printing: "#FBBF24"
  cat-staff: "#34D399"
  cat-other: "#9CA3AF"
typography:
  display:
    fontFamily: '"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif'
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: "3.5rem"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: '"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif'
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: "2.5rem"
    letterSpacing: "-0.01em"
  title:
    fontFamily: '"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif'
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "0"
  body:
    fontFamily: '"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
    letterSpacing: "0"
  label:
    fontFamily: '"IBM Plex Sans", "Noto Sans Arabic", system-ui, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
    letterSpacing: "0.02em"
rounded:
  sm: "0.125rem"
  DEFAULT: "0.25rem"
  md: "0.375rem"
  lg: "0.5rem"
  xl: "0.75rem"
  full: "9999px"
spacing:
  gutter: "1rem"
  margin-mobile: "1rem"
  margin-desktop: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.DEFAULT}"
    padding: "0 1rem"
    height: "48px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.DEFAULT}"
    padding: "0 1rem"
    height: "48px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.DEFAULT}"
    padding: "0 1rem"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.error-container}"
    textColor: "{colors.on-error-container}"
    rounded: "{rounded.DEFAULT}"
    padding: "0 1rem"
    height: "48px"
  card:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "1rem"
  field-input:
    backgroundColor: "{colors.surface-container-low}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.DEFAULT}"
    padding: "0 0.75rem"
    height: "48px"
  chip-solid:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.xl}"
    padding: "0.25rem 0.75rem"
  chip-outline:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: "0.25rem 0.75rem"
---

# Design System: Pillars Voice Ops — Cairo Dusk

## 1. Overview

**Creative North Star: "The Cairo Dusk Dashboard"**

Cairo Dusk is a warm-dark interface for people working in the field at the edge of daylight. The room is dim — a hotel ballroom at 1am, a venue load-out under sodium streetlights, the back of a van — and one ember accent does almost all the work. Neutrals are tinted toward warm brown, never neutral gray; the obsidian background reads as deep, not cold; the ember (#EC5A2E) appears rarely enough that when it does, it means "act now." Everything else recedes so the user's expense, their receipt, their voice transcript can stay center stage.

This system explicitly rejects the generic SaaS-dashboard aesthetic — no purple gradients, no glassmorphism, no hero-metric template, no rows of identical icon-headline-text cards. It rejects the Mint/Expensify/QuickBooks finance-app reflex — no navy + green, no pie charts, no "spending insights" framing. It rejects the Western-default fintech of navy + gold and cold corporate neutrals; the warmth is the point. It uses Material 3's token vocabulary because the role names are useful, but it must never look like a Google reference app — no FAB-as-default, no rigid elevation, no all-caps Roboto.

**Key Characteristics:**
- One ember accent, used sparingly (≤10% of any screen), against a warm-tinted obsidian field.
- IBM Plex Sans for both Latin and Arabic, sized for reading at arm's length under sun or low light.
- Flat by default. Depth comes from tonal surface containers, not shadows.
- 48px minimum interactive height; 44×44px tap target floor.
- Logical properties throughout (ps-/pe-/ms-/me-); RTL is the default, not the adaptation.
- Category color appears as a 4px inline-start stripe on cards — the one sanctioned use of a side-stripe in this system.

## 2. Colors

A warm-tinted dark palette with four named brand accents and an eight-color category set. Every neutral is biased toward the brown-amber range of the obsidian field; there is no `#000`, no `#fff`, no truly neutral gray on a primary surface.

### Primary

- **Streetlight Ember** (`#EC5A2E`): The single decisive accent. Used on the primary button, the record-button core, the focus ring, the active filter chip, and the field-input focus state. Never decoration; always action or attention. If it appears, the user is meant to do something or notice that something happened.

### Secondary

- **Cairo Obsidian** (`#161B26`): The named brand dark. Sits beneath ember as button text and chip text — the high-contrast pair that makes ember readable in sunlight. Also the `primary-container` role.
- **Linen** (`#FBF8F2`): The warm off-white. Reserved for the light theme; in the dark theme it appears only as inverse-surface for momentary inversions (toasts, snackbars, biometric-prompt sheets).

### Tertiary

- **Pistachio** (`#89D7A8`): Success and confirmation. Used for sync-complete, validation-passed, biometric-enrolled. Functional only — never as a decorative accent.

### Neutral (warm-tinted, dark theme)

- **Surface** (`#16130c`): The default page background. Deep, warm, biased to brown rather than blue.
- **Surface Container Low / Container / Container High / Container Highest** (`#1e1b14` → `#221f17` → `#2d2a21` → `#38342c`): The tonal elevation ladder. Depth without shadows.
- **On Surface** (`#e9e2d5`): Primary text. Warm cream, never pure white.
- **On Surface Variant** (`#c6c6cc`): Secondary text. Slightly cooler to recede beside on-surface.
- **Outline** (`#909096`) / **Outline Variant** (`#45474c`): Strong and quiet borders respectively.

### Category palette (functional, never decorative)

Eight category colors carry the expense taxonomy. Each is paired with its own icon and label — color is never the only signal.

- **cat-food** `#F59E0B` (amber) · **cat-transport** `#3B82F6` (blue) · **cat-supplies** `#A78BFA` (violet) · **cat-venue** `#EC4899` (pink) · **cat-equipment** `#22D3EE` (cyan) · **cat-printing** `#FBBF24` (yellow) · **cat-staff** `#34D399` (green) · **cat-other** `#9CA3AF` (neutral)

### Named Rules

**The One Ember Rule.** Streetlight Ember covers ≤10% of any given screen. Its rarity is its meaning. If two ember elements compete on one screen, one of them is wrong.

**The No-Cold-Neutral Rule.** Every neutral is tinted toward the obsidian hue. `#000`, `#fff`, and untinted grays are forbidden on primary surfaces; they read as foreign against the warm field.

**The Color-Plus-Shape Rule.** Status and category are never communicated by color alone. Pair every color signal with an icon, label, or shape so the UI works in direct sunlight, on cracked screens, and for color-vision-different users.

## 3. Typography

**Display Font:** IBM Plex Sans (with Noto Sans Arabic, system-ui fallback)
**Body Font:** IBM Plex Sans (with Noto Sans Arabic, system-ui fallback)
**Label / Mono Font:** IBM Plex Sans (the system is intentionally single-family)

**Character:** One typeface, two scripts, full parity. IBM Plex Sans was chosen because it ships a real Arabic companion that shares weight, x-height, and rhythm with the Latin — Arabic does not look like a translation, it looks native. The pairing reads as engineered, calm, slightly technical, never decorative.

### Hierarchy

- **Display** (700, 3rem / 48px, line-height 56px, letter-spacing −0.02em): Reserved for empty-state hero numbers (today's total on the home screen) and the largest moments. One per screen, at most.
- **Headline Large** (600, 2rem / 32px desktop · 1.5rem / 24px mobile, line-height 2.5rem / 2rem, letter-spacing −0.01em / 0): Page titles. The mobile step is a separate token because field coordinators read this on a phone — desktop sizes shrink visibly under thumb scroll.
- **Headline Medium** (600, 1.25rem / 20px, line-height 1.75rem): Section headers, card headlines, modal titles.
- **Body Large** (400, 1.125rem / 18px, line-height 1.75rem): Primary expense-row content, transcript display. Sized up for sunlight readability.
- **Body Medium** (400, 1rem / 16px, line-height 1.5rem): Default body. Cap line length at 65–75ch on the admin dashboard.
- **Label Large** (600, 0.875rem / 14px, letter-spacing +0.02em): Button text, field labels, primary chips.
- **Label Medium** (500, 0.75rem / 12px, letter-spacing +0.04em): Status chips, helper text, metadata.
- **Code** (400, 0.875rem / 14px): Monospaced contexts where they appear (API key display, audit log diffs).

### Named Rules

**The Western Digits Rule.** Numerals always render in Western digits (0–9) regardless of UI language. Arabic-Indic numerals (٠–٩) are forbidden — they break receipt cross-referencing for users who read both scripts. Enforced via `numberingSystem: 'latn'` and the `ar-u-nu-latn` locale.

**The Two-Headline Rule.** Headline Large has a mobile-specific token because the same `2rem` that reads as confident on desktop reads as bombastic on a 6″ phone. Always use `text-headline-lg-mobile` on viewports < 640px for page titles.

**The Logical-Property Rule.** Typography never uses `text-left` or `text-right`. Only `text-start`, `text-end`. Arabic RTL is the default; Latin is the second locale.

## 4. Elevation

The system is **flat by default**. Depth is conveyed through tonal surface layering, not shadows. There are five surface containers (`surface-container-lowest` → `surface-container-highest`) that step lightness while preserving hue, and that ladder does the work that `box-shadow` does in lifted systems.

Shadows appear only as **focus and selection state**, never as ambient elevation. Cards, modals, sheets, and tooltips at rest have a border (`outline-variant`) and a tonally-lifted background — no `box-shadow` at rest.

### Focus / state vocabulary

- **Focus ring** (`box-shadow: 0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-ember)`): Double-ring focus indicator on buttons — surface-colored inner ring to break contact with the element, ember outer ring as the visible signal.
- **Input focus** (`box-shadow: 0 0 0 1px var(--color-ember)`): Single-pixel ember halo plus border-color shift on text fields.

### Named Rules

**The Flat-At-Rest Rule.** Surfaces are flat at rest. Shadows appear only in response to state — focus, validation error, pressed. A card that has a shadow when nothing has happened to it is wrong.

**The Tonal-Ladder Rule.** When you need depth, climb the surface-container ladder. Don't reach for `box-shadow` first.

## 5. Components

### Buttons

- **Shape:** Gently rounded edges (`rounded-DEFAULT` = 4px / 0.25rem). Pills, FABs, and sharp-cornered buttons are not part of this system.
- **Sizing:** Minimum height 48px. Compact variant 40px (`.btn-sm`) only for dense admin tables and inline secondary actions. Icon-only buttons are 48×48 minimum.
- **Primary:** Streetlight Ember background, Cairo Obsidian text. Hover dims via `filter: brightness(0.95)`; active via `brightness(0.9)`. No transform, no shadow.
- **Secondary:** Transparent background, on-surface text, 2px on-surface border. Hover fills with `surface-container`.
- **Ghost:** Transparent background, on-surface text, no border. Hover fills with `surface-container`. For tertiary actions only.
- **Danger:** `error-container` background, `on-error-container` text. Used for destructive confirmations only, never for navigation.
- **Focus:** Double-ring focus visible (see Elevation).
- **Disabled:** `opacity: 0.5`, `cursor: not-allowed`, pointer-events disabled via `aria-disabled="true"` (not the native `disabled` attribute, so screen readers still announce).

### Inputs / Fields

- **Shape:** 4px radius, 48px minimum height, full-width inside its column.
- **Background:** `surface-container-low` — slightly lifted from the page, so the field reads as an interactive surface, not a hole.
- **Border:** 1px `outline-variant` at rest.
- **Focus:** Border-color shifts to ember, plus a 1px ember `box-shadow` halo. No 2px ring inside the field — too aggressive for typing.
- **Error:** Border + box-shadow shift to `error` color; helper text becomes error text in the same size as the label-medium scale.
- **Label** lives above the field, `text-label-lg`, on-surface; **helper** lives below, `text-label-md`, on-surface-variant. Never floating labels — they fail in RTL and steal one-thumb scroll time.

### Cards

- **Shape:** 6px radius (`rounded-md`). Compact variant 4px, large variant 8px.
- **Background:** `surface-container`. Hover (interactive variant): `surface-container-high`. Active: `surface-container-highest`.
- **Border:** 1px `outline-variant`. Always present — this is what gives the card its edge without a shadow.
- **Padding:** 1rem default; 0.5rem compact; 1.5rem large.
- **Internal hierarchy:** No nested cards. Ever. If you need internal structure, use sectioning and tonal background steps, not card-in-card.

### The Category Stripe (sanctioned exception)

Expense cards may carry a 4px `border-inline-start` colored stripe drawn from the category palette (`cat-food`, `cat-transport`, etc.). **This is the one sanctioned use of a colored side-stripe in this system.** It exists because category is the most-scanned attribute of an expense list, and the leading stripe is faster to read at a thumb-scroll than an icon-plus-text combination. Pair it with a category icon and a label — never use the stripe as the sole category signal.

Any other use of `border-inline-start` or `border-inline-end` greater than 1px as a colored accent — on callouts, alerts, list items, or non-expense cards — is forbidden.

### Chips

- **Shape:** Pill (`rounded-xl` = 12px), 24–32px height. Always uppercase, `text-label-md`, +0.04em letter-spacing.
- **Status / Category** (`chip-status`, `chip-category`): Background is the tone color mixed 10% with transparent; text is the full tone color. Quiet by default; relies on context to be legible.
- **Solid:** Ember background, obsidian text. Reserved for primary chips (active filter, key action).
- **Outline:** Transparent, 1px outline-variant border, on-surface text. For passive filter options.
- **Pressed / selected:** 2px ember border around the chip — replaces the outline-variant.

### Bottom Navigation

- **Position:** Sticky to the bottom of the viewport, above `env(safe-area-inset-bottom)`.
- **Background:** `surface-container-low` with a 1px top border (`outline-variant`). No blur, no glass.
- **Items:** 48px tap targets, icon-above-label, `text-label-md`. Active item gets `on-surface` color; inactive gets `on-surface-variant`. The active item does **not** get an ember dot or pill — ember is reserved for action, not for nav state.

### App Header

- **Position:** Sticky to the top, below `env(safe-area-inset-top)`.
- **Background:** `surface` (matches page), so the header doesn't read as a separate band at rest. A 1px bottom border (`outline-variant`) appears only after the user has scrolled past 8px.
- **Title:** `text-headline-lg-mobile` on mobile, `text-headline-lg` on desktop. Always `text-start`.
- **Back chevron:** 48×48 ghost button at the inline-start. RTL-aware via `<ArrowLeft>` mirrored or `<ArrowRight>` swapped at render time.

## 6. Do's and Don'ts

### Do:

- **Do** use Streetlight Ember (`#EC5A2E`) sparingly — primary button, record-button core, focus ring, active state. Nothing else.
- **Do** keep every neutral tinted toward obsidian. Use `surface`, `on-surface`, `outline-variant`, never `#000`, `#fff`, or untinted grays.
- **Do** climb the `surface-container` tonal ladder when you need depth. `lowest` → `low` → `container` → `high` → `highest`.
- **Do** use IBM Plex Sans for both Latin and Arabic. Set `lang="ar"` and the Arabic glyphs swap in automatically.
- **Do** use logical properties: `ps-*` / `pe-*` / `ms-*` / `me-*` / `text-start` / `text-end`. Always.
- **Do** render numerals in Western digits regardless of UI language. `numberingSystem: 'latn'` is project policy.
- **Do** pair every color-coded state with an icon, label, or shape. Color alone is never the signal.
- **Do** enforce 48px minimum interactive height, 44×44px tap-target floor on icon-only controls.
- **Do** show sync state and offline status visibly and calmly. Never alarm the user that a network request is pending; this is the default state.

### Don't:

- **Don't** ship the generic SaaS dashboard. No purple gradients, no hero-metric template (giant number + supporting stats), no rows of identical icon-headline-text cards, no glassmorphism. If a designer could mistake a screen for Vercel or a Linear marketing clone, it has failed.
- **Don't** reach for Mint / Expensify / QuickBooks reflexes. No navy + green, no pie charts as the first instinct, no "spending insights" framing.
- **Don't** use navy + gold or cold corporate fintech neutrals. The warmth is the point.
- **Don't** make the UI look like a Material 3 reference app. The token names are Material's; the visual language is not. No FAB-as-default, no all-caps Roboto, no rigid elevation ladder.
- **Don't** use `border-left` / `border-right` / `border-inline-start` / `border-inline-end` greater than 1px as a colored accent — except for the sanctioned expense-card category stripe. Side-stripes on callouts, alerts, list items, or non-expense cards are forbidden.
- **Don't** use `background-clip: text` with a gradient. Gradient text is decorative and never meaningful here. Emphasis comes from weight and size.
- **Don't** use Arabic-Indic numerals (٠–٩). They break receipt cross-referencing. Western digits everywhere, always.
- **Don't** use physical-direction utilities (`pl-*`, `pr-*`, `text-left`, `text-right`, `ml-*`, `mr-*`). The repo has a lint guard (`npm run lint:rtl`); honor it.
- **Don't** hardcode hex values outside `src/styles/tokens.css`. The repo has a lint guard (`npm run lint:hex`); honor it.
- **Don't** nest cards. Card-in-card is always wrong; use tonal surface steps instead.
- **Don't** use floating labels on inputs. They fail in RTL and steal one-thumb scroll time. Label above, helper below.
- **Don't** add a `box-shadow` at rest. Shadows are reserved for focus and validation state.
- **Don't** use em dashes (`—`) or double hyphens (`--`) in UI copy. Use commas, colons, semicolons, periods, or parentheses.
- **Don't** add exclamation marks, celebratory micro-copy, or apologetic error language. State what happened, state what to do, get out of the way.
