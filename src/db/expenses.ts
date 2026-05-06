import { db } from './database';
import { generateUUID } from './uuid';
import { assertValidTransition } from './status-machine';
import type {
  LocalExpense,
  CreateExpenseInput,
  UpdateExpenseInput,
  ExpenseStatus,
} from './types';
import { ExpenseNotFound, QuotaExceeded } from './types';

export async function createExpense(
  data: CreateExpenseInput,
  employeeId: number
): Promise<string> {
  const now = new Date();
  const device_uuid = generateUUID();

  const expense: LocalExpense = {
    device_uuid,
    employee_id: employeeId,
    amount: data.amount ?? null,
    currency: data.currency ?? null,
    vendor: data.vendor ?? null,
    category: data.category ?? null,
    description: data.description ?? null,
    expense_date: data.expense_date ?? null,
    project: null,
    notes: null,
    audio_blob: data.audio_blob ?? null,
    audio_mime_type: data.audio_mime_type ?? null,
    image_blob: data.image_blob ?? null,
    extracted_data: data.extracted_data ?? null,
    ai_extraction: null,
    raw_transcription: null,
    paid_with_personal_funds: data.paid_with_personal_funds ?? false,
    status: 'draft',
    synced_at: null,
    created_at: now,
    updated_at: now,
    retry_count: 0,
    backoff_until: null,
    last_failed_at: null,
    failure_reason: null,
    latitude: null,
    longitude: null,
    location_accuracy: null,
    location_captured_at: null,
  };

  try {
    await db.expenses.add(expense);
    return device_uuid;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'Browser storage quota exceeded',
          operation: 'createExpense',
          device_uuid,
          timestamp: now.toISOString(),
        })
      );
      throw new QuotaExceeded();
    }
    throw error;
  }
}

export async function getExpense(
  deviceUuid: string
): Promise<LocalExpense | undefined> {
  return await db.expenses.get(deviceUuid);
}

export async function updateExpense(
  deviceUuid: string,
  data: UpdateExpenseInput
): Promise<void> {
  return db.transaction('rw', db.expenses, async () => {
    const expense = await getExpense(deviceUuid);
    if (!expense) {
      throw new ExpenseNotFound(deviceUuid);
    }

    const updateData: Partial<LocalExpense> = {
      ...data,
      updated_at: new Date(),
    };

    try {
      await db.expenses.update(deviceUuid, updateData);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'Browser storage quota exceeded',
            operation: 'updateExpense',
            device_uuid: deviceUuid,
            timestamp: new Date().toISOString(),
          })
        );
        throw new QuotaExceeded();
      }
      throw error;
    }
  });
}

export async function deleteExpense(deviceUuid: string): Promise<void> {
  await db.expenses.delete(deviceUuid);
}

export async function transitionStatus(
  deviceUuid: string,
  newStatus: ExpenseStatus
): Promise<void> {
  return db.transaction('rw', db.expenses, async () => {
    const expense = await getExpense(deviceUuid);
    if (!expense) {
      throw new ExpenseNotFound(deviceUuid);
    }

    assertValidTransition(expense.status, newStatus);

    const updateData: Partial<LocalExpense> = {
      status: newStatus,
      updated_at: new Date(),
    };

    if (newStatus === 'synced') {
      updateData.synced_at = new Date();
    }

    try {
      await db.expenses.update(deviceUuid, updateData);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        console.warn(
          JSON.stringify({
            level: 'warn',
            message: 'Browser storage quota exceeded',
            operation: 'transitionStatus',
            device_uuid: deviceUuid,
            from: expense.status,
            to: newStatus,
            timestamp: new Date().toISOString(),
          })
        );
        throw new QuotaExceeded();
      }
      throw error;
    }
  });
}

export async function getExpensesByStatus(
  status: ExpenseStatus
): Promise<LocalExpense[]> {
  return await db.expenses.where('status').equals(status).toArray();
}

export async function getExpensesByEmployee(
  employeeId: number
): Promise<LocalExpense[]> {
  return await db.expenses.where('employee_id').equals(employeeId).toArray();
}

export async function getPendingSyncCount(): Promise<number> {
  return await db.expenses.where('status').equals('pending_sync').count();
}

export async function getAllExpenses(): Promise<LocalExpense[]> {
  return await db.expenses.orderBy('created_at').reverse().toArray();
}
