import { db } from './database';
import { generateUUID } from './uuid';
import type { LocalCorrection, CreateCorrectionInput } from './types';

export async function createCorrection(
  data: CreateCorrectionInput
): Promise<string> {
  const id = generateUUID();

  const correction: LocalCorrection = {
    id,
    expense_device_uuid: data.expense_device_uuid,
    field_name: data.field_name,
    original_value: data.original_value,
    corrected_value: data.corrected_value,
    is_synced: 0,
    created_at: new Date(),
  };

  await db.corrections.add(correction);
  return id;
}

export async function getCorrectionsByExpense(
  expenseUuid: string
): Promise<LocalCorrection[]> {
  return await db.corrections
    .where('expense_device_uuid')
    .equals(expenseUuid)
    .toArray();
}

export async function markCorrectionSynced(id: string): Promise<void> {
  await db.corrections.update(id, { is_synced: 1 });
}

export async function getUnsyncedCorrections(): Promise<LocalCorrection[]> {
  return await db.corrections.where('is_synced').equals(0).toArray();
}
