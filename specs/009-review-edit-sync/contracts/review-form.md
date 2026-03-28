# Contract: Review Form Component

**Feature Branch**: `009-review-edit-sync`
**Date**: 2026-03-27

---

## Purpose

The `ReviewForm` component is the core human-in-the-loop gate between AI extraction output and expense submission. It renders a pre-filled editable form, runs the diff engine on confirm, and transitions the expense to `pending_sync`.

---

## Component Interface

```typescript
interface ReviewFormProps {
  /** The local expense record from Dexie, including ai_extraction snapshot */
  expense: LocalExpense;

  /** Called when the user confirms and the expense has been saved with pending_sync status */
  onConfirmed: (expenseDeviceUuid: string) => void;

  /** Called when the user taps the back/cancel button */
  onCancel: () => void;
}
```

---

## Behavior Contract

### Field Initialization

| Form Field | Initialized From | Editable |
|-----------|-----------------|---------|
| Amount | `expense.ai_extraction.amount` (as string) | YES |
| Vendor | `expense.ai_extraction.vendor ?? ''` | YES |
| Category | `expense.ai_extraction.category ?? ''` | YES |
| Custom Category | `''` (empty) | YES (shown when category === 'other') |
| Project | `expense.ai_extraction.project ?? ''` | YES |
| Notes | `expense.ai_extraction.notes ?? ''` | YES |

### Confirm Button Rules

- `isConfirmEnabled = amount.trim() !== '' && vendor.trim() !== ''`
- Button renders as `disabled` + `aria-disabled="true"` when `!isConfirmEnabled`

### On Confirm

1. Compute `corrections = diffEngine(expense.ai_extraction, formValues)`
2. For each correction:
   a. Save `LocalCorrection` via `db.corrections.add(...)`
   b. Update `entityGlossary` via `upsertGlossaryEntry(fieldName, correction.corrected_value, correction.original_value)`
3. Update expense: `db.expenses.update(device_uuid, { ...formValues, status: 'pending_sync', synced_at: null })`
4. Call `onConfirmed(expense.device_uuid)`

### Raw Transcription Display

- Render `expense.raw_transcription` above the form in a read-only `<pre>` or styled `<p>` element
- If null/empty: render a placeholder message (i18n key: `review.no_transcription`)
- Display is always visible; not collapsible in v1

---

## Diff Engine Contract (`diffEngine`)

```typescript
function diffEngine(
  ai: AIExtractionSnapshot,
  user: ExpenseReviewFormState
): LocalCorrectionDraft[]
```

### Rules

| Field | Correction Created When |
|-------|------------------------|
| `vendor` | `user.vendor !== ai.vendor` (case-sensitive, trim both) |
| `category` | `user.categoryValue !== ai.category` where `categoryValue = category === 'other' ? 'other:' + customCategory : category` |
| `project` | `user.project !== (ai.project ?? '')` |
| `notes` | `user.notes !== (ai.notes ?? '')` |
| `amount` | `ai.amount` is null → always create; otherwise `|user - ai| / ai > 0.05` |

### Return Type

```typescript
interface LocalCorrectionDraft {
  expense_device_uuid: string;
  field_name: string;
  original_value: string;  // ai value, coerced to string
  corrected_value: string; // user value, coerced to string
  created_at: Date;
  is_synced: false;
}
```

---

## Autocomplete Sub-Contract

The Vendor and Project inputs use inline autocomplete:

- Trigger: user input changes (debounced 150ms)
- Source: `db.entityGlossary.where('field_name').equals(fieldName)...` filtered by `startsWith` on `canonical_value`
- Sort: `usage_count DESC`
- Max: 5 results
- Selection: fills the input with `canonical_value`; increments `usage_count` and refreshes `last_used_at` in Dexie immediately

---

## i18n Keys Required

```
review.title
review.raw_transcription_label
review.no_transcription
review.amount_label
review.amount_placeholder
review.vendor_label
review.vendor_placeholder
review.category_label
review.category_placeholder
review.category_other_label
review.category_other_placeholder
review.project_label
review.project_placeholder
review.notes_label
review.notes_placeholder
review.confirm_button
review.confirm_disabled_hint
review.cancel_button
review.category.food_beverage
review.category.transport
review.category.supplies
review.category.venue
review.category.equipment
review.category.printing
review.category.staff
review.category.other
autocomplete.no_results
```

---

## Accessibility Requirements

- All form inputs have associated `<label>` via `htmlFor` / `id`
- Autocomplete list: `role="listbox"`, items `role="option"`, connected via `aria-controls`
- Confirm button: `aria-disabled` when disabled (not just HTML `disabled` attribute)
- Minimum tap target: 44×44px for all interactive elements (Tailwind class: `min-h-[44px] min-w-[44px]`)
