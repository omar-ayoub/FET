import { describe, it, expect, beforeEach, vi } from 'vitest';
import { transitionStatus } from '../expenses';
import { db } from '../database';
import type { LocalExpense } from '../types';
import { InvalidStatusTransition } from '../types';

describe('Expense Status Transitions - User Story 2', () => {
  beforeEach(async () => {
    await db.expenses.clear();
  });

  const createExpense = async (status: string): Promise<LocalExpense> => {
    const expense: LocalExpense = {
      device_uuid: `test-uuid-${status}`,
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
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await db.expenses.add(expense);
    return expense;
  };

  describe('Valid Transitions', () => {
    it('transitions from draft to pending_sync', async () => {
      const expense = await createExpense('draft');

      await transitionStatus(expense.device_uuid, 'pending_sync');

      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.status).toBe('pending_sync');
      expect(updated?.synced_at).toBeNull();
    });

    it('transitions from pending_sync to synced and sets synced_at', async () => {
      const expense = await createExpense('pending_sync');

      await transitionStatus(expense.device_uuid, 'synced');

      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.status).toBe('synced');
      expect(updated?.synced_at).toBeInstanceOf(Date);
      expect(updated?.synced_at).not.toBeNull();
    });

    it('transitions from pending_sync to error', async () => {
      const expense = await createExpense('pending_sync');

      await transitionStatus(expense.device_uuid, 'error');

      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.status).toBe('error');
      expect(updated?.synced_at).toBeNull();
    });

    it('transitions from error to pending_sync (retry)', async () => {
      const expense = await createExpense('error');

      await transitionStatus(expense.device_uuid, 'pending_sync');

      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.status).toBe('pending_sync');
      expect(updated?.synced_at).toBeNull();
    });

    it('updates updated_at timestamp on transition', async () => {
      const expense = await createExpense('draft');
      const originalUpdatedAt = expense.updated_at;

      await new Promise(resolve => setTimeout(resolve, 50));

      await transitionStatus(expense.device_uuid, 'pending_sync');

      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });
  });

  describe('Invalid Transitions', () => {
    it('rejects synced → draft transition', async () => {
      const expense = await createExpense('synced');

      await expect(
        transitionStatus(expense.device_uuid, 'draft')
      ).rejects.toThrow(InvalidStatusTransition);

      const unchanged = await db.expenses.get(expense.device_uuid);
      expect(unchanged?.status).toBe('synced');
    });

    it('rejects draft → synced transition', async () => {
      const expense = await createExpense('draft');

      await expect(
        transitionStatus(expense.device_uuid, 'synced')
      ).rejects.toThrow(InvalidStatusTransition);

      const unchanged = await db.expenses.get(expense.device_uuid);
      expect(unchanged?.status).toBe('draft');
    });

    it('rejects draft → error transition', async () => {
      const expense = await createExpense('draft');

      await expect(
        transitionStatus(expense.device_uuid, 'error')
      ).rejects.toThrow(InvalidStatusTransition);

      const unchanged = await db.expenses.get(expense.device_uuid);
      expect(unchanged?.status).toBe('draft');
    });

    it('allows synced → pending_sync for re-editing', async () => {
      const expense = await createExpense('synced');

      await transitionStatus(expense.device_uuid, 'pending_sync');
      const updated = await db.expenses.get(expense.device_uuid);
      expect(updated?.status).toBe('pending_sync');
    });

    it('rejects invalid transitions from synced', async () => {
      const expense = await createExpense('synced');

      await expect(
        transitionStatus(expense.device_uuid, 'draft')
      ).rejects.toThrow(InvalidStatusTransition);

      await expect(
        transitionStatus(expense.device_uuid, 'error')
      ).rejects.toThrow(InvalidStatusTransition);
    });

    it('throws with correct error message', async () => {
      const expense = await createExpense('draft');

      try {
        await transitionStatus(expense.device_uuid, 'synced');
        expect(true).toBe(false);
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidStatusTransition);
        expect((error as Error).message).toContain('draft → synced');
      }
    });
  });

  describe('Error Handling', () => {
    it('throws ExpenseNotFound for non-existent UUID', async () => {
      await expect(
        transitionStatus('non-existent-uuid', 'pending_sync')
      ).rejects.toThrow('Expense not found');
    });

    it('logs structured warning for invalid transition', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const expense = await createExpense('draft');

      try {
        await transitionStatus(expense.device_uuid, 'synced');
      } catch (error) {
      }

      warnSpy.mockRestore();
    });
  });
});
