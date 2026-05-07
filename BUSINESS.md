# Pillars Voice Ops — Business Overview

## What it is

**Pillars Voice Ops** is a mobile-first app for capturing event-related expenses by voice. A field coordinator running an event in Egypt presses a button, says (in Arabic or English) something like "I just paid 350 pounds to Karim for transport," takes a photo of the receipt, and that's it. The app does the rest — transcribes the voice, extracts the structured data (amount, vendor, category, project), saves the receipt, captures the location, and syncs everything back to the office.

It works offline. Coordinators in tents, basements, and parking garages can keep working; their entries upload as soon as connectivity returns.

It works in Arabic. The interface is Arabic-first, right-to-left, with English as a one-tap toggle. Everything from the AI prompts to the date formatting respects bilingual users.

## Who it is for

- **Field coordinators** — the people running events on the ground. They cannot fill out spreadsheets between activities; they need a 5-second action.
- **Operations managers** — the people reconciling expenses at the end of each day. They need clean structured data, not voice memos.
- **Finance / leadership** — the people answering "where did the money go?" They need accurate categorization, vendor history, and audit trails.
- **Integrators** — accounting systems, BI dashboards, or ERPs that need a feed of completed expenses with attachments.

## The problem

Event operations in field-heavy industries (cultural events, conferences, weddings, hospitality, construction) generate hundreds of small cash expenses per event. Capturing them traditionally means:

1. Coordinator scribbles on paper or a Notes app.
2. End-of-day, someone types it into a spreadsheet (often the wrong amount, wrong vendor name, wrong category).
3. Receipts pile up in a plastic bag and get lost.
4. Reimbursements take weeks.
5. Finance reconciles from incomplete data.

The cost is real money lost to error and fraud, and real productivity lost to manual transcription.

## The solution

**One tap → speak → done.** A coordinator captures a complete, structured expense record — amount, vendor, category, receipt photo, GPS location, timestamp — in under 10 seconds, while still walking between tasks.

Everything that follows is automatic:

- AI transcribes the voice in Arabic or English.
- AI extracts the amount, vendor name, category, and project from the transcript.
- The user gets a one-screen review where they can correct anything wrong (a tap, not a re-entry).
- The corrected data syncs to the central database.
- Every correction the user makes feeds back into the AI prompt, so accuracy improves over time per organization, per event, per coordinator.
- Integrations (accounting, BI, ERPs) pull completed records via a dedicated, key-authenticated read API.

## How a coordinator uses it (a day in the life)

1. **Morning, on-site.** Opens the app. Logs in once (email + password, or biometric / passkey on subsequent visits). Permissions for microphone, camera, and location are requested in a single bundled flow.
2. **First expense.** Pays for ice. Holds the record button, says "350 to the ice supplier," releases. Snaps a quick photo of the receipt. Taps confirm.
3. **The phone vibrates** confirming the entry was saved. The coordinator moves on without looking at the screen.
4. **No signal in the basement.** Records three more expenses anyway. They sit in a queue on the device.
5. **Back upstairs.** Connectivity returns; the queue drains automatically — no action required.
6. **End of day.** All entries are visible to the operations manager in the admin panel, with photos, locations on a map, and AI-confidence flags where the coordinator corrected something.

## Why voice (and not a form)

A typed form has 5 fields, takes 30+ seconds, requires both hands, and breaks the coordinator's flow. Voice takes 3 seconds, requires one hand, and produces the same structured data because the AI does the parsing. The bottleneck is no longer data entry — it's just speaking.

This matters most in two contexts where forms fail entirely:
- **Hands occupied** (carrying equipment, holding cash, signing for delivery).
- **Walking between activities** where stopping to type is socially awkward.

## Why offline-first

Egypt's event venues — basements, tents, hotel ballrooms with thick walls — routinely have spotty connectivity. A traditional cloud app would either lose data or block the user mid-entry. Pillars writes every capture to local storage **before** any network call. The user never sees a spinner. Sync is a background concern.

## Why bilingual

Arabic is the working language. Forcing coordinators to operate in English costs accuracy (vendor names mis-typed) and adoption (older or less-formal staff disengage). Pillars is Arabic-default, with full RTL layout, Arabic AI prompts, and Western numerals enforced in both languages so amounts always read consistently.

## Why corrections feed back into the AI

Generic AI is good at general Arabic but mediocre at *your specific* coordinators, vendors, and projects. The first time the coordinator says "Abu Tarek's stand," the AI guesses; the coordinator corrects it. The next time, the AI knows. The system learns the organization's vocabulary without anyone training a model.

This is captured in two places:
- A **corrections log** that records every AI→human edit (what the AI extracted, what the human changed it to).
- A **glossary** of canonical vendor names with aliases, so "Abu Tarek," "أبو طارق," and "Abu Tariq" all resolve to the same entity.

Both flow into the AI prompt on subsequent extractions.

## What admins see

A web dashboard with:

- **Today's totals**, broken down by project and category.
- **Expense list** with status (pending, completed, error), with one-click drill-down to:
  - The original voice recording.
  - The receipt photo.
  - The coordinator's location at the moment of capture, on a Google Maps embed.
  - The AI's first guess and every correction the coordinator applied.
- **Employee management** — invite by email; the user gets a setup link, sets their own password, optionally enrolls a passkey.
- **Runtime configuration** — adjust the category list, AI prompts, max recording duration, retry policy, etc., without redeploying.
- **AI usage and cost** — per user, per day, per model. Watch costs in real time.
- **Audit log** of every admin action.
- **Integration keys** — issue read-only API keys for accounting / ERP / BI consumers, each with its own audit trail and rate limit.

## Trust & safety

- Login is email + password with bcrypt and account lockout after repeated failures.
- IP-based rate limiting protects against credential stuffing.
- Optional biometric / passkey enrollment after first login, so daily re-entry is one tap.
- Files are served via short-lived HMAC signed URLs that contain no path — path traversal is structurally impossible.
- Every authenticated user can only modify their own entries; admins can read and override.
- All data lives in PostgreSQL on a single VPS under TLS (Let's Encrypt). No third-party storage.
- Production runs with strict security headers (CSP, HSTS, no framing) and disabled API docs.

## Where this matters most

- **Event production companies** running multiple events in parallel.
- **Hospitality & catering** with rotating sites and cash-heavy operations.
- **NGOs and development programs** doing field disbursements with strict audit requirements.
- **Construction & project sites** where supervisors handle micro-procurement.
- **Family-run operations** where the founder used to do all the bookkeeping and is now trying to delegate without losing visibility.

The common thread: **field-heavy, cash-heavy, Arabic-speaking operations where data quality has been bottlenecked by data entry.**

## Roadmap themes (not commitments)

- Multi-currency receipts (capture vendor's quoted currency separately from settlement currency).
- Per-project budget thresholds with live alerts to admin when an event is trending over.
- Receipt OCR fallback when the coordinator can't speak (silent environment, cultural setting, hearing-impaired user).
- Configurable approval workflows for expenses above a threshold.
- Native mobile wrapper (today the app installs as a PWA on iOS and Android, which covers most needs but loses some platform integrations).

## Why this exists

Most expense tools are built for office workers reconciling credit-card statements. Pillars is built for the person standing in a parking lot with a roll of cash and three things to do at once. The product's hard constraints — voice-first, offline-first, Arabic-first, sub-10-second capture — exist because anything slower simply doesn't get used in the field, and anything that doesn't get used produces no data, which is how you end up with a plastic bag of receipts at the end of the event.
