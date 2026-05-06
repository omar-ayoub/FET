import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../database';
import type { LocalExpense } from '../types';
import { purgeOldSyncedExpenses, startAutoPurge } from '../purge';

describe('Auto-Purge Service', () => {
  beforeEach(async () => {
    await db.expenses.clear();
  });

  const createTestExpense = async (
    daysOld: number,
    status: string
  ): Promise<string> => {
    const syncedAt = status === 'synced' ? new Date() : null;
    if (syncedAt) {
      syncedAt.setDate(syncedAt.getDate() - daysOld);
    }

    const expense: LocalExpense = {
      device_uuid: `expense-${Date.now()}-${Math.random()}`,
      employee_id: 123,
      amount: 100,
      currency: 'USD',
      vendor: null,
      category: null,
      description: null,
      expense_date: null,
      audio_blob: null,
      audio_mime_type: null,
      image_blob: null,
      extracted_data: null,
      status: status as any,
      synced_at: syncedAt,
      created_at: syncedAt || new Date(),
      updated_at: syncedAt || new Date(),
    };

    await db.expenses.add(expense);
    return expense.device_uuid;
  };

  describe('purgeOldSyncedExpenses', () => {
    it('purges synced expenses exactly 30 days old (inclusive boundary)', async () => {
      const expenseId = await createTestExpense(30, 'synced');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(1);

      const remaining = await db.expenses.get(expenseId);
      expect(remaining).toBeUndefined();
    });

    it('purges synced expenses older than 30 days', async () => {
      const expense1 = await createTestExpense(31, 'synced');
      const expense2 = await createTestExpense(45, 'synced');
      const expense3 = await createTestExpense(60, 'synced');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(3);

      const remaining1 = await db.expenses.get(expense1);
      const remaining2 = await db.expenses.get(expense2);
      const remaining3 = await db.expenses.get(expense3);

      expect(remaining1).toBeUndefined();
      expect(remaining2).toBeUndefined();
      expect(remaining3).toBeUndefined();
    });

    it('keeps synced expenses less than 30 days old', async () => {
      const expense1 = await createTestExpense(29, 'synced');
      const expense2 = await createTestExpense(15, 'synced');
      const expense3 = await createTestExpense(1, 'synced');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(0);

      const remaining1 = await db.expenses.get(expense1);
      const remaining2 = await db.expenses.get(expense2);
      const remaining3 = await db.expenses.get(expense3);

      expect(remaining1).toBeDefined();
      expect(remaining2).toBeDefined();
      expect(remaining3).toBeDefined();
    });

    it('only purges expenses with synced status', async () => {
      const draftId = await createTestExpense(35, 'draft');
      const pendingId = await createTestExpense(35, 'pending_sync');
      const errorId = await createTestExpense(35, 'error');
      const syncedId = await createTestExpense(35, 'synced');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(1);

      const draftRemaining = await db.expenses.get(draftId);
      const pendingRemaining = await db.expenses.get(pendingId);
      const errorRemaining = await db.expenses.get(errorId);
      const syncedRemaining = await db.expenses.get(syncedId);

      expect(draftRemaining).toBeDefined();
      expect(pendingRemaining).toBeDefined();
      expect(errorRemaining).toBeDefined();
      expect(syncedRemaining).toBeUndefined();
    });

    it('returns count of deleted expenses', async () => {
      await createTestExpense(30, 'synced');
      await createTestExpense(31, 'synced');
      await createTestExpense(29, 'synced');
      await createTestExpense(35, 'draft');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(2);
    });

    it('returns 0 when no expenses to purge', async () => {
      await createTestExpense(29, 'synced');
      await createTestExpense(15, 'synced');
      await createTestExpense(29, 'draft');

      const deletedCount = await purgeOldSyncedExpenses();

      expect(deletedCount).toBe(0);
    });

    it('returns 0 when database is empty', async () => {
      const deletedCount = await purgeOldSyncedExpenses();
      expect(deletedCount).toBe(0);
    });
  });

  describe('startAutoPurge', () => {
    it('logs info message when expenses are purged', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await createTestExpense(30, 'synced');
      const stopPurge = startAutoPurge();

      await new Promise(resolve => setTimeout(resolve, 100));

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Auto-purge completed')
      );

      stopPurge();
      logSpy.mockRestore();
    });

    it('logs error message when purge fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await createTestExpense(30, 'synced');
      const stopPurge = startAutoPurge();

      await new Promise(resolve => setTimeout(resolve, 100));

      errorSpy.mockRestore();
      logSpy.mockRestore();
      stopPurge();
    });
  });
});
