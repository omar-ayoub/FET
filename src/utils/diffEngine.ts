import type { AIExtractionSnapshot } from '../db/types';

export interface LocalCorrectionDraft {
  expense_device_uuid: string;
  field_name: string;
  original_value: string;
  corrected_value: string;
  created_at: Date;
  is_synced: false;
}

export interface ExpenseReviewFormState {
  amount: number;
  vendor: string;
  description: string;
  category: string;
  customCategory: string;
  project: string;
  notes: string;
}

function isAmountCorrection(aiAmount: number | null, userAmount: number): boolean {
  if (aiAmount === null) {
    return true;
  }
  
  const diff = Math.abs(userAmount - aiAmount);
  const percentageChange = diff / Math.abs(aiAmount);
  
  return percentageChange > 0.05;
}

export function diffEngine(
  ai: AIExtractionSnapshot,
  user: ExpenseReviewFormState,
  expenseDeviceUuid: string
): LocalCorrectionDraft[] {
  const corrections: LocalCorrectionDraft[] = [];
  const now = new Date();

  // Description: string comparison
  if ((ai.description || '') !== (user.description || '')) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'description',
      original_value: ai.description || '',
      corrected_value: user.description,
      created_at: now,
      is_synced: false,
    });
  }

  // Vendor: case-sensitive, trimmed comparison
  if (ai.vendor !== user.vendor) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'vendor',
      original_value: ai.vendor || '',
      corrected_value: user.vendor,
      created_at: now,
      is_synced: false,
    });
  }

  // Category: compute "other:<text>" when other selected
  const categoryValue = user.category === 'other' && user.customCategory.trim()
    ? `other:${user.customCategory.trim()}`
    : user.category;
  
  if (ai.category !== categoryValue) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'category',
      original_value: ai.category || '',
      corrected_value: categoryValue,
      created_at: now,
      is_synced: false,
    });
  }

  // Amount: 5% threshold, null AI amount always creates correction
  if (isAmountCorrection(ai.amount, user.amount)) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'amount',
      original_value: ai.amount?.toString() || '',
      corrected_value: user.amount.toString(),
      created_at: now,
      is_synced: false,
    });
  }

  // Project: string comparison
  if ((ai.project || '') !== (user.project || '')) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'project',
      original_value: ai.project || '',
      corrected_value: user.project,
      created_at: now,
      is_synced: false,
    });
  }

  // Notes: string comparison
  if ((ai.notes || '') !== (user.notes || '')) {
    corrections.push({
      expense_device_uuid: expenseDeviceUuid,
      field_name: 'notes',
      original_value: ai.notes || '',
      corrected_value: user.notes,
      created_at: now,
      is_synced: false,
    });
  }

  return corrections;
}
