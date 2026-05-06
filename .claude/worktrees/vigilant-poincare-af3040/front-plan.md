# Pillars Voice Ops — Front-End Implementation Plan

**Audience for this plan:** GLM (an LLM coding assistant). This document is a self-contained brief. GLM has not seen the critique conversation. Every instruction below must be actionable without additional context.

**Source files being revised:**
- `ui-ux-reference/main-hub.html`
- `ui-ux-reference/oin-login.html`
- `ui-ux-reference/reiew-modal.html`

**Scope:** These files are static HTML design references. The goal is to rebuild them as three clean HTML files that demonstrate the corrected design language. Later, this design language will be ported to the real React 18 + Vite + Tailwind 3 + RTL PWA codebase.

---

## 0. Product context GLM must internalize before writing a single line

Pillars Voice Ops is a **voice-to-expense** Progressive Web App for **Pillars**, an **event management company in Cairo, Egypt**. The users are **Arabic-speaking field workers** (event coordinators, drivers, logistics staff) operating **outdoors, in bright sun, often one-handed, often while walking or driving**. Technical literacy is **low to moderate**.

The aesthetic benchmark is **WhatsApp**, not Bloomberg Terminal, not a defense console, not a crypto dashboard. Calm, quiet, high-contrast, legible in sunlight, fast to scan, forgiving of error. If a WhatsApp designer would laugh at an element, delete it.

**Primary language: Egyptian Arabic. Secondary: English (toggle-able).** All layouts must work in RTL.

**Currency:** EGP, shown with both Western Arabic numerals (1,250.00) and with an option for Eastern Arabic numerals (١٬٢٥٠٫٠٠) — default to Western for now, plan for toggle.

---

## 1. Non-negotiable bans (GLM must not reintroduce these)

GLM must **not** use any of the following in the revised files:

1. **No Inter font.** Use `IBM Plex Sans Arabic` (primary, supports Arabic + Latin) paired with `IBM Plex Sans` for Latin-only fallback. Weights needed: 400, 500, 600, 700. No other weights.
2. **No `font-black` (weight 900) anywhere.** 700 is the heaviest weight allowed.
3. **No `uppercase` + `tracking-widest` on body/UI text.** Allowed only on a single eyebrow label style (section kicker), and only in Latin mode. Arabic never uses uppercase.
4. **No glassmorphism.** Delete all `backdrop-blur-*`, `.glass-panel`, `bg-white/80`-with-blur patterns.
5. **No gradient orbs / blur blobs / mesh gradients.** Delete the fixed decorative `blur-[100px] rounded-full` divs and `radial-gradient` body backgrounds.
6. **No glow shadows on buttons.** Replace `shadow-[0_20px_50px_rgba(0,74,198,0.4)]` and `shadow-primary/30` with a single flat elevation shadow: `0 1px 2px rgba(0,0,0,0.06), 0 2px 6px rgba(0,0,0,0.04)`.
7. **No decorative stock images.** Delete the "microchip circuitry" image on the login page.
8. **No gradient text.** Solid colors only.
9. **No `rounded-full` on rectangles.** See §4 shape rules.
10. **No tactical/military/ops vocabulary.** Banned words (English AND Arabic equivalents): "Vault", "Mission Control", "Pre-Flight", "Tactical", "Ops", "Ledger", "Operational Overhead", "Vendor Entity", "Central Synchronization", "Secure Voice-to-Vault". Replace with plain words: "Home", "History", "Review", "Confirm", "Vendor", "Category".
11. **No `rounded-full` pulse rings behind the mic button.** One quiet visual treatment, not a stack of three.
12. **No `text-[10px]` or smaller on functional UI.** Minimum functional text size is **14px** (Latin) / **15px** (Arabic — Arabic needs slightly larger for legibility parity).
13. **No tap targets smaller than 44×44px.** PIN buttons target **72×72px**.
14. **No Tailwind CDN in final PWA.** For these reference HTML files the CDN is acceptable to keep single-file deliverables, but flag in a comment that production must use compiled Tailwind.

---

## 2. Design tokens (authoritative — use these, nothing else)

Paste this token set into each HTML file's Tailwind config. Do not invent additional colors.

```js
tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Neutrals — tinted slightly toward brand hue (cool green-blue)
        ink:      { 900: "#0e1513", 700: "#384541", 500: "#6b7874", 300: "#b6bfbc", 100: "#e4e8e6", 50: "#f4f6f5" },
        paper:    { DEFAULT: "#fbfbfa", raised: "#ffffff", sunk: "#f1f3f1" },
        // Brand — calm WhatsApp-adjacent green, NOT the defense-console blue
        brand:    { 900: "#0a4f3c", 700: "#127a5f", 500: "#1aa37f", 300: "#8fd9c6", 100: "#dff3ec" },
        // Status
        success:  { fg: "#0f6b4e", bg: "#dff3ec" },
        warning:  { fg: "#8a5a00", bg: "#fdeccb" },
        danger:   { fg: "#a4231e", bg: "#fbe2e0" },
        // Dark mode mirrors — computed, not glow
        dark: {
          paper:    "#0e1513",
          raised:   "#17201d",
          sunk:     "#0a0f0d",
          ink900:   "#f1f3f1",
          ink700:   "#c9d1ce",
          ink500:   "#8a938f",
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', '"IBM Plex Sans"', "system-ui", "sans-serif"],
      },
      fontSize: {
        // Semantic scale only — do NOT freeform arbitrary sizes
        "caption": ["0.8125rem", { lineHeight: "1.25rem", letterSpacing: "0" }], // 13px (Latin micro only)
        "body":    ["0.9375rem", { lineHeight: "1.5rem" }],   // 15px
        "body-lg": ["1.0625rem", { lineHeight: "1.625rem" }], // 17px
        "h3":      ["1.25rem",   { lineHeight: "1.75rem" }],  // 20px
        "h2":      ["1.5rem",    { lineHeight: "2rem" }],     // 24px
        "h1":      ["2rem",      { lineHeight: "2.375rem" }], // 32px
        "amount":  ["2.5rem",    { lineHeight: "1", letterSpacing: "-0.02em" }], // 40px for money
      },
      borderRadius: {
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",   // cards, sheets
        xl: "20px",   // bottom-sheet top
        pill: "9999px",
      },
      boxShadow: {
        e1: "0 1px 2px rgba(0,0,0,0.06), 0 2px 6px rgba(0,0,0,0.04)",
        e2: "0 2px 4px rgba(0,0,0,0.06), 0 8px 16px rgba(0,0,0,0.06)",
        sheet: "0 -8px 24px rgba(0,0,0,0.08)",
      },
    },
  },
};
```

Load the font with `<link rel="preconnect" href="https://fonts.googleapis.com">` and `<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">`.

---

## 3. Typography rules

- **Default body:** `font-sans text-body text-ink-900` (weight 400).
- **Primary actions and amounts:** weight 700.
- **Labels above inputs:** weight 500, `text-caption`, `text-ink-700`, **mixed-case** (not uppercase) in Arabic; `uppercase tracking-[0.08em]` allowed only in Latin.
- **No more than two weights visible on one screen** except for the amount field.
- **Line-height:** body 1.6, headings 1.2.
- **Arabic text:** add `lang="ar" dir="rtl"` on the root when Arabic is primary. Numbers stay LTR inside RTL text (browser handles via bidi).

---

## 4. Shape and elevation rules

- **Radii:** only `rounded-md` (12px) for inputs, `rounded-lg` (16px) for cards and bottom-sheet body, `rounded-xl` (20px) for sheet top corners, `rounded-pill` for chips, status badges, and circular-or-pill buttons only.
- **`rounded-full` is banned on any element whose width ≠ height** unless it is a true pill button with no text wrapping.
- **Elevation:** only `shadow-e1` (cards), `shadow-e2` (floating action, active state), `shadow-sheet` (bottom sheet). No colored shadows. No glow.
- **Borders:** 1px `border-ink-100` (light) or `border-dark-raised/50` (dark). No thick colored accent borders (`border-b-4` patterns — delete).

---

## 5. Motion rules

- Allowed transitions: `opacity`, `transform` (translate, scale), `background-color`, `color`, `border-color`.
- Durations: 120ms (micro), 200ms (standard), 360ms (sheet entrance).
- Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)` (ease-out-quart). No bounce, no elastic.
- Active press state: `active:scale-[0.98]` on buttons. No `active:scale-90` (too much).
- **Delete the `animate-ping` triple pulse ring** behind the mic button. Replace with a single subtle scale pulse on the button itself when recording is *active*: `@keyframes recordPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.04)} }` — and only runs while actually recording, never as idle decoration.
- Respect `prefers-reduced-motion: reduce` — disable the record pulse entirely in that case.

---

## 6. Copy rewrite table (English → plain English / Arabic)

GLM must replace every instance. The Arabic column is the primary label in the revised files. English becomes a `data-en` attribute for later toggle wiring.

| Current (bad) | New Arabic (primary) | New English (fallback) |
|---|---|---|
| PILLARS VAULT | بيلرز | Pillars |
| ONLINE / OFFLINE | متصل / غير متصل | Online / Offline |
| Voice Hub | الرئيسية | Home |
| System Ready | جاهز | Ready |
| Hold to Speak | اضغط واتكلم | Hold to speak |
| Snap Receipt | صور الفاتورة | Snap receipt |
| Secure voice-to-vault processing active. All data encrypted locally. | *(delete entirely)* | *(delete entirely)* |
| Recent Activity | آخر المصاريف | Recent expenses |
| VIEW ALL | عرض الكل | View all |
| Synced | تم الحفظ | Saved |
| Pending Sync | في الانتظار | Pending |
| Enter Secure PIN | أدخل الرقم السري | Enter PIN |
| Identity Verification | *(delete — redundant)* | *(delete)* |
| Forgot Secure PIN? | نسيت الرقم السري؟ | Forgot PIN? |
| Clear | مسح | Clear |
| Verify | تأكيد | Confirm |
| PILLARS VOICE OPS | بيلرز | Pillars |
| Mission Control | *(delete the whole section — see §7.3)* | *(delete)* |
| OPERATIONAL STATUS | *(delete)* | *(delete)* |
| LIVE SYNCING | يتم الحفظ | Saving |
| LAST VOICE ENTRY | آخر تسجيل | Last recording |
| DAILY OPS | *(delete entirely — meaningless stat)* | *(delete)* |
| PENDING REVIEW | للمراجعة | To review |
| Pre-Flight Review | مراجعة | Review |
| Confirm & Sync Data | تأكيد وحفظ | Confirm and save |
| Review tactical metadata before central ledger synchronization. | راجع التفاصيل قبل الحفظ | Check the details before saving. |
| Amount (EGP) | المبلغ (ج.م) | Amount (EGP) |
| Vendor Entity | المورد | Vendor |
| Ops Category | الفئة | Category |
| Active Project | المشروع | Project |
| Material Procurement | مشتريات | Supplies |
| Logistics & Transport | مواصلات | Transport |
| Field Equipment | معدات | Equipment |
| Operational Overhead | مصاريف عامة | General |
| Confirm & Sync | تأكيد وحفظ | Confirm and save |
| Cancel Action | إلغاء | Cancel |
| MISSIONS | الشغل | Tasks |
| RECORD | تسجيل | Record |
| HISTORY | السجل | History |

**Rule:** If a label is not in this table, delete it. Every remaining word must earn its place.

---

## 7. File-by-file implementation

### 7.1 `main-hub.html` (revised home screen)

Structure top to bottom:

1. **Minimal header** (48px tall):
   - Left: wordmark "بيلرز" (Pillars) in weight 600, size `h3`, no shield icon.
   - Right: connectivity pill — when online, `bg-success-bg text-success-fg` with 6px dot + "متصل"; when offline, `bg-ink-100 text-ink-700` with "غير متصل". This must render correctly for both states — include both as HTML comments showing the swap.
   - 1px `border-ink-100` bottom divider. No blur, no sticky shadow.

2. **Single hero area** (occupies middle of viewport, centered vertically):
   - **One** big round mic button, 196×196px, `bg-brand-500`, `shadow-e2`, no glow, no ping rings.
   - Icon: 72px mic glyph, solid fill (use Lucide SVG inline — not Material Symbols CDN; see §8).
   - Label inside button: "اضغط واتكلم" weight 600, `text-body-lg`, white.
   - A small secondary action below the mic, as a text-link with icon, NOT a second big button: "📷 صور الفاتورة" — `text-ink-700`, weight 500, underline on hover only.
   - No "System Ready / Voice Hub" eyebrow and headline stack. Delete it. The mic button is self-explanatory.
   - No "Secure voice-to-vault processing active" paragraph. Delete it.

3. **Recent expenses list** (below hero, tight):
   - Section label: "آخر المصاريف" weight 600, `text-body-lg`, `text-ink-900`. No uppercase, no tracking-widest. Right-side "عرض الكل" link in `text-brand-700`, weight 500, `text-body`.
   - Items: rectangular cards, `rounded-lg` (NOT `rounded-full`), `bg-paper-raised`, `shadow-e1`, 16px padding, 12px vertical gap between cards. No `border-b-4` accent stripe.
   - Each item, RTL layout:
     - Right (start in RTL): 44×44px `rounded-pill` circle with category icon, `bg-ink-50 text-ink-700`.
     - Middle: vendor name weight 600 `text-body-lg`; category weight 400 `text-body` `text-ink-500`, mixed-case.
     - Left (end in RTL): amount weight 700 `text-body-lg` (not h1 — don't scream), and a compact status chip beneath: green "تم الحفظ" check, or amber "في الانتظار" sync-arrow. Status chip uses `rounded-pill`, 2px vertical padding, 8px horizontal, `text-caption`.
   - Render **3 items**, one of which is explicitly the `Pending Sync` state.

4. **Empty state** (include as a commented-out HTML alternative inside this file):
   - When list is empty, show: mic-hand icon (line icon, 40px), one sentence in Arabic: "ابدأ بتسجيل أول مصروف — اضغط المايك في الأعلى." ("Start by recording your first expense — press the mic above."). No English. No CTA button. The mic above IS the CTA.

5. **Bottom nav** (fixed, 64px tall):
   - Three items only: `تسجيل` (center, primary — mic icon), `الرئيسية` (home), `السجل` (history).
   - In this screen: `الرئيسية` is active — `text-brand-700`, icon filled. Inactive items: `text-ink-500`, icon stroked.
   - Background: solid `bg-paper-raised`, 1px `border-ink-100` top. **No `backdrop-blur`, no glow, no `-translate-y-2` lifted center button** — lift pattern is a 2024 tell; all three nav items sit flat.

6. **Body background:** flat `bg-paper`. Delete the fixed gradient-orb decorative overlay entirely.

### 7.2 `oin-login.html` → **rename to `pin-login.html`** (fix typo) and rewrite

Structure:

1. **Same minimal header** as main-hub (wordmark + connectivity pill).

2. **Centered column**, max-width 360px:
   - Small eyebrow: "الرقم السري" weight 500 `text-caption text-ink-700` mixed-case.
   - Heading: "أدخل الرقم السري" (or "Enter PIN" in Latin mode) — weight 600 `text-h1 text-ink-900`. No tracking-tight extreme.
   - **PIN dots:** 4 circles, 16×16px, 16px gap. Filled: `bg-ink-900`. Empty: `border-2 border-ink-300 bg-transparent`. **No glow, no `ring-4`, no drop shadow.** On error shake: `translate-x` 3-step keyframe, ±6px, 240ms.
   - **Numpad:** 3×4 grid, 16px gap. Each button 72×72px `rounded-pill`, `bg-paper-raised`, `border border-ink-100`, `shadow-e1`. Number weight 600 `text-h2` (24px). Active: `bg-ink-50`, `scale-[0.96]`.
   - Bottom-left cell: "مسح" (Clear) — text-link style, no border, `text-ink-500`, `text-body`, centered. Icon above text: backspace line icon 20px.
   - Bottom-right cell: "تأكيد" (Confirm) — primary button, `bg-brand-500 text-white`, `rounded-pill`, 72×72px, check icon 24px + label `text-caption` weight 600.

3. **Below numpad:** "نسيت الرقم السري؟" (`Forgot PIN?`) — text-link, `text-brand-700`, weight 500, `text-body`, 32px top margin. No underline by default, underline on hover/focus-visible.

4. **Delete the microchip circuitry background image entirely.** Delete the `fixed bottom-0 left-0 ... gradient-to-t` decorative div entirely. Plain `bg-paper` body. The calm empty space IS the outdoor aesthetic.

5. **Error state** (include as an alternate HTML block with a comment): after 3 wrong attempts, dots turn `bg-danger-fg`, message below: "الرقم غير صحيح — حاول مرة أخرى" in `text-danger-fg text-body`. After 5 wrong attempts, disable numpad and show countdown.

### 7.3 `reiew-modal.html` → **rename to `review-sheet.html`** (fix typo + correct component name) and rewrite

The current file bundles a fake "Mission Control" dashboard *behind* the review modal. **Delete the entire `<main>` background dashboard** — there is no Mission Control screen in this product. The review sheet should appear over the home screen (main-hub.html) in real use.

For this static reference file, show the review sheet over a **dimmed snapshot of main-hub.html's content** (use a simple dark overlay `bg-ink-900/40`, no `backdrop-blur`).

Sheet structure:

1. **Bottom sheet**, `rounded-t-xl`, `bg-paper-raised`, `shadow-sheet`, max-width 560px, margin auto. Slide up 360ms ease-out on mount.

2. **Drag handle:** 40×4px `rounded-pill bg-ink-300` centered, 12px top margin, 20px bottom margin.

3. **Header row:**
   - Left (start): heading "مراجعة" weight 600 `text-h2`. Beneath it, one line subhead: "راجع التفاصيل قبل الحفظ." weight 400 `text-body text-ink-500`.
   - Right (end): a close "×" icon button 40×40px `rounded-pill` `text-ink-500`, no background. This is the escape hatch — the current design has no close X, only a "Cancel Action" button at the bottom.

4. **Voice transcript block** (NEW — does not exist in current file, but is critical for this product):
   - Small label "ما قلته" (`What you said`) weight 500 `text-caption text-ink-700`.
   - Quoted transcript in Arabic, weight 400 `text-body text-ink-900`, italicized, with open/close Arabic quotes «».
   - Small "▶︎ تشغيل" link below to replay the audio — weight 500 `text-caption text-brand-700`.
   - Rationale: users must be able to verify what the AI heard.

5. **Form fields** (vertically stacked, NOT 2-column grid — Arabic forms read better single-column on mobile):
   - Each field: label above input. Label: weight 500 `text-caption text-ink-700` mixed-case.
   - Input: full width, 56px tall, `rounded-md`, 1px `border-ink-300`, `bg-paper-raised`, 16px horizontal padding, `text-body-lg` weight 500. Focus: `border-brand-500`, 2px inner ring `ring-brand-300/40`, no glow.
   - **Amount field:** `inputmode="decimal"`, weight 700 `text-amount` (40px), value right-aligned in RTL (so numbers read naturally). Suffix "ج.م" (EGP) inside input, `text-ink-500` weight 500 `text-body`, positioned start-side in RTL.
   - **Vendor field:** text input, free text. Show the AI's guess filled in. Include a small "suggestion chip row" below — up to 3 recent vendors as tappable chips (`rounded-pill`, `bg-ink-50`, `text-ink-700`, 12px padding, active: `bg-brand-100 text-brand-900`).
   - **Category field:** a horizontal chip scroller, NOT a native `<select>`. Chips: "مشتريات", "مواصلات", "معدات", "مصاريف عامة". Selected chip: `bg-brand-500 text-white`. Rationale: one tap vs dropdown three taps.
   - **Project field:** native `<select>` is fine here (list can be long), `rounded-md`, matching input style. Chevron on end-side.

6. **AI confidence hint** (NEW):
   - Below the form, a subtle row: info icon (14px) + "راجع المبلغ والمورد — الذكاء الاصطناعي مش متأكد ١٠٠٪." (`Check amount and vendor — AI isn't fully sure.`) in `text-caption text-ink-500`. Show only when backend returns low confidence. Include as a commented-out alternate.

7. **Actions:**
   - Primary: "تأكيد وحفظ" — full-width, 56px tall, `rounded-md`, `bg-brand-500 text-white`, weight 600 `text-body-lg`. No cloud icon. No shadow. Active: `bg-brand-700`, `scale-[0.98]`.
   - Secondary: "إلغاء" — full-width, 48px tall, transparent background, `text-ink-700` weight 500 `text-body`. Mixed-case.
   - 12px gap between the two. No uppercase.

8. **Offline-aware variant** (commented alternate): when offline, primary button reads "حفظ — هيترفع لما النت يرجع" (`Save — will upload when connection returns`) and uses `bg-ink-900` instead of brand. No error, no blocker — offline-first is the default, not the exception.

---

## 8. Icons

Stop loading Material Symbols over the network. Inline **Lucide** SVG icons directly in the HTML. Reason: (a) faster cold start in Egyptian 3G, (b) smaller, sharper, more neutral visual language than Material's filled glyphs. Required icons and their Lucide names:

- mic → `mic`
- camera → `camera`
- shopping bag → `shopping-bag`
- utensils → `utensils`
- car → `car`
- check-circle → `check-circle-2`
- rotate-cw (pending sync) → `rotate-cw`
- history → `clock-3`
- home → `home`
- backspace → `delete`
- close → `x`
- play → `play`
- info → `info`
- chevron-down → `chevron-down`

For this static reference deliverable, paste the SVG source of each icon inline (GLM can fetch from https://lucide.dev/). Width/height: 20px default, 24px for primary actions, 72px for the hero mic button. Stroke width 1.75. Color: inherit via `currentColor`.

---

## 9. Accessibility and outdoor-use hardening

1. **Contrast:** every text/background pair must be ≥ WCAG AA (4.5:1 for body, 3:1 for large text). Primary actions must hit ≥ 7:1 (AAA). The brand-500 (#1aa37f) on white is ~3.1:1 — **only use it as a background with white text**, never as foreground text on white. For links on white, use `brand-700` (#127a5f, ~4.8:1).
2. **Focus-visible:** every interactive element gets `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500`. Do not remove default outlines without replacing them.
3. **Tap targets:** minimum 44×44px. PIN buttons 72×72px. Close buttons 40×40px (smaller OK because they're secondary).
4. **Motion:** every animation wrapped in `@media (prefers-reduced-motion: no-preference) { ... }`.
5. **Viewport:** remove `maximum-scale=1.0, user-scalable=no` from the viewport meta — accessibility violation. Let users zoom.
6. **Language attributes:** `<html lang="ar" dir="rtl">` as default. Sections that are Latin-only get `lang="en" dir="ltr"` overrides.
7. **Numbers in Arabic layout:** wrap amounts in `<bdi>` to prevent bidi breaking.

---

## 10. States to include (as commented alternates in each file)

Each HTML file must contain commented-out alternate blocks demonstrating the following states. Do not show multiple states simultaneously on screen; use HTML comments with clear markers.

**main-hub.html:**
- `<!-- STATE: offline -->` header pill swap
- `<!-- STATE: recording -->` mic button with recordPulse animation + red border + "بيسجل..." label
- `<!-- STATE: processing -->` mic button disabled, spinner overlay, "بيحلل الصوت..." ("Analyzing audio...")
- `<!-- STATE: empty-history -->` activity section replaced with empty-state message
- `<!-- STATE: sync-queue-3 -->` small badge on history nav item showing count

**pin-login.html:**
- `<!-- STATE: error -->` wrong PIN — dots red + shake + helper text
- `<!-- STATE: locked-out -->` numpad disabled + countdown "حاول تاني بعد ٠٠:٣٠"

**review-sheet.html:**
- `<!-- STATE: low-confidence -->` AI hint row visible
- `<!-- STATE: offline -->` primary button swapped to "حفظ — هيترفع لما النت يرجع"
- `<!-- STATE: saving -->` primary button disabled with inline spinner

---

## 11. Delivery format

GLM produces **three files**, each self-contained (Tailwind CDN acceptable here), each ≤ 400 lines of HTML excluding commented state alternates:

1. `ui-ux-reference/main-hub.html` (overwrite)
2. `ui-ux-reference/pin-login.html` (new — old `oin-login.html` deleted)
3. `ui-ux-reference/review-sheet.html` (new — old `reiew-modal.html` deleted)

At the top of each file, include an HTML comment block stating: filename, purpose, primary user action, states included, last revised date (2026-04-17).

At the bottom of each file, include an HTML comment with a checklist confirming: (a) no `font-black`, (b) no `backdrop-blur`, (c) no decorative orbs/mesh, (d) no uppercase body text, (e) RTL verified, (f) all copy from §6 table, (g) Lucide icons inline (no Material CDN), (h) viewport allows zoom.

---

## 12. Order of operations for GLM

1. Read this plan fully before editing.
2. Delete `oin-login.html` and `reiew-modal.html` (renaming fixes typos).
3. Write the shared Tailwind config + font link as a reusable snippet (GLM may include it inline in each file since these are static references).
4. Build `pin-login.html` first — smallest surface, proves the tokens and type scale.
5. Build `main-hub.html` second — applies the shape/elevation rules at list-scale.
6. Build `review-sheet.html` third — applies form patterns and the new transcript + confidence blocks.
7. Self-review against the §11 bottom-of-file checklist before declaring done.
8. Do not invoke `/polish` or other commands — this plan is the whole spec. If something is ambiguous, default to "quieter and more WhatsApp-like," never "more elaborate."

---

## 13. What success looks like

When a Pillars event coordinator with dusty hands, squinting in Cairo afternoon sun, opens the app: they see a calm green mic button and their last three expenses in Arabic. They press and hold, speak in Egyptian dialect, release, glance at a simple sheet with their amount and vendor, tap تأكيد, done. No "Vault". No "Mission Control". No glow. No tactical drag. The interface stays out of their way.

If a future critique still scores **Match System / Real World** below 3, this plan failed. That single heuristic is the north star.
