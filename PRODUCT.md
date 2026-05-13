# Product

## Register

product

## Users

Event coordinators working in the field in Egypt, primarily bilingual (Arabic/English, Arabic-first). They are on their phones, often outdoors in bright sunlight, frequently one-handed, sometimes offline, and almost always in a hurry between tasks at a venue. The job to be done: capture an expense the moment it happens — say it out loud, snap the receipt, move on — and trust that the data will be accurate, synced, and reviewable later. Secondary users are admins running the operation: managing employees, reviewing AI usage and costs, tuning the AI prompt glossary, and auditing security from a desk in a browser.

## Product Purpose

Pillars Voice Ops turns voice + a receipt photo into a structured expense record without the user having to type, navigate a form, or remember a category taxonomy. AI handles transcription, vendor disambiguation, and category inference; the human only reviews and corrects. Every correction improves the next extraction. Success looks like: a coordinator at a venue can record an expense in under 5 seconds, never loses data when the network drops, and an admin can close out an event with a clean expense ledger without chasing receipts.

## Brand Personality

**Confident, calm, fast.** The voice is unhurried but never slow — like a senior coordinator who has done this a thousand times. No exclamation marks, no celebratory micro-copy, no apology when something fails. State what happened, state what to do, get out of the way. The interface should feel like a well-worn tool, not a product demo.

Emotional targets: trust ("my expense is captured"), control ("I can fix what the AI got wrong"), relief ("I don't have to think about this until later").

## Anti-references

What this is explicitly NOT:

- **Generic SaaS dashboard.** No purple gradients, no hero-metric template (giant number + supporting stats), no endless grids of identical icon-headline-text cards, no glassmorphism. If a designer could mistake a screen for Vercel, Linear's marketing site, or any Stripe-clone, it has failed.
- **Banking / expense-tracker tropes.** No Mint, Expensify, QuickBooks, or YNAB aesthetic. No navy-and-green palette, no pie charts as the first instinct, no "spending insights" framing. This is a field capture tool, not a personal finance app.
- **Western-default fintech.** No navy + gold, no cold corporate neutrals, no Wall Street gravitas. The product was made in and for Egypt; the aesthetic should reflect that without being a souvenir.
- **Material Design by-the-book.** The token system uses Material 3 role names (surface-container, primary-container, etc.) because they are a useful vocabulary, but the resulting UI must never look like a Google reference app — no FAB-as-default, no rigid elevation ladder, no all-caps labels, no Roboto-feel.

## Design Principles

1. **The thumb is the user's primary tool.** Every primary action sits at thumb-reach on a phone held one-handed. Minimum 44×44px tap targets. Destructive or recovery actions stay easy to reach when something goes wrong outdoors.
2. **Speed is the feature.** Pre-fill aggressively from AI; never make the user type what we can infer. Reduce taps before reducing screens. A second saved per expense compounds across a 12-hour event day.
3. **Bilingual native, not bilingual bolted-on.** Arabic RTL is the default; English is the second locale, not the canonical one. Logical properties only. Arabic-Indic numerals are forbidden — coordinators read receipts in Western digits.
4. **Sunlight readable, indoor comfortable.** 7:1 contrast minimum on critical text. The light theme survives direct sun on a phone screen; the dark theme survives a dim hotel ballroom at 1am. Both are first-class — neither is a courtesy mode.
5. **Offline is the default state, not the failure mode.** Every screen assumes "no network right now" is normal. Sync state is visible, never alarming. The app must never block the user because a request is pending.
6. **Show the work, not the spinner.** When the AI extracts an expense, show what it heard, what it inferred, and what it's unsure about. The user is the editor, not the operator.

## Accessibility & Inclusion

- **Standard**: WCAG 2.1 AA as the floor, plus stricter project-specific rules: 7:1 contrast on all primary text (AAA-equivalent), 44×44px minimum tap targets, full RTL parity (no LTR-only layouts), and full keyboard reachability on the admin dashboard.
- **Languages**: Arabic (RTL, default) and English (LTR). All UI text is translatable via `t()`. No hardcoded strings.
- **Numerals**: Western digits only (`numberingSystem: 'latn'`). Arabic-Indic numerals (٠-٩) must never render — coordinators read receipts and totals in Western digits regardless of UI language.
- **Motion**: Respect `prefers-reduced-motion`. No bounce/elastic curves. Animations are functional (state transitions, focus moves), not decorative.
- **Color**: Never rely on hue alone for state. Pair every color signal with a shape, icon, or label so the UI works in bright sun, on a damaged screen, and for users with color vision differences.
- **Offline**: Accessibility features must not depend on network — error messages, validation, and screen reader labels all work offline.
