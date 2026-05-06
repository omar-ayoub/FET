import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../database';
import {
  createExpense,
  transitionStatus,
  getExpensesByStatus,
  getExpensesByEmployee,
  getPendingSyncCount,
} from '../expenses';
import type { CreateExpenseInput } from '../types';

describe('Expense Queries - User Story 3', () => {
  beforeEach(async () => {
    await db.expenses.clear();
  });

  const createTestExpense = async (
    employeeId: number,
    amount?: number
  ): Promise<string> => {
    const input: CreateExpenseInput = {
      amount: amount ?? 100,
      currency: 'USD',
    };
    return await createExpense(input, employeeId);
  };

  describe('getExpensesByStatus', () => {
    it('filters expenses by status', async () => {
      await createTestExpense(123, 100);
      await createTestExpense(123, 200);
      const uuid3 = await createTestExpense(123, 300);
      const uuid4 = await createTestExpense(123, 400);

      await transitionStatus(uuid3, 'pending_sync');
      await transitionStatus(uuid4, 'pending_sync');
      await transitionStatus(uuid4, 'synced');

      const draftExpenses = await getExpensesByStatus('draft');
      const pendingExpenses = await getExpensesByStatus('pending_sync');
      const syncedExpenses = await getExpensesByStatus('synced');

      expect(draftExpenses).toHaveLength(2);
      expect(pendingExpenses).toHaveLength(1);
      expect(syncedExpenses).toHaveLength(1);
    });

    it('returns empty array when no expenses match status', async () => {
      await createTestExpense(123);

      const syncedExpenses = await getExpensesByStatus('synced');
      expect(syncedExpenses).toHaveLength(0);
    });

    it('returns all expenses with specified status', async () => {
      for (let i = 0; i < 5; i++) {
        const uuid = await createTestExpense(123, i * 100);
        await transitionStatus(uuid, 'pending_sync');
        await transitionStatus(uuid, 'error');
      }

      const errorExpenses = await getExpensesByStatus('error');
      expect(errorExpenses).toHaveLength(5);
    });
  });

  describe('getExpensesByEmployee', () => {
    it('filters expenses by employee_id', async () => {
      await createTestExpense(123, 100);
      await createTestExpense(123, 200);
      await createTestExpense(456, 300);
      await createTestExpense(789, 400);

      const emp123Expenses = await getExpensesByEmployee(123);
      const emp456Expenses = await getExpensesByEmployee(456);
      const emp789Expenses = await getExpensesByEmployee(789);

      expect(emp123Expenses).toHaveLength(2);
      expect(emp456Expenses).toHaveLength(1);
      expect(emp789Expenses).toHaveLength(1);
    });

    it('returns empty array when employee has no expenses', async () => {
      await createTestExpense(123);

      const emp456Expenses = await getExpensesByEmployee(456);
      expect(emp456Expenses).toHaveLength(0);
    });

    it('includes all expenses for employee regardless of status', async () => {
      await createTestExpense(123, 100);
      const uuid2 = await createTestExpense(123, 200);
      const uuid3 = await createTestExpense(123, 300);
      const uuid4 = await createTestExpense(123, 400);

      await transitionStatus(uuid2, 'pending_sync');
      await transitionStatus(uuid3, 'pending_sync');
      await transitionStatus(uuid3, 'synced');
      await transitionStatus(uuid4, 'pending_sync');
      await transitionStatus(uuid4, 'error');

      const emp123Expenses = await getExpensesByEmployee(123);
      expect(emp123Expenses).toHaveLength(4);
    });

    it('includes all expenses for employee regardless of status - verify all statuses present', async () => {
      await createTestExpense(123, 100);
      const uuid2 = await createTestExpense(123, 200);
      const uuid3 = await createTestExpense(123, 300);
      const uuid4 = await createTestExpense(123, 400);

      await transitionStatus(uuid2, 'pending_sync');
      await transitionStatus(uuid3, 'pending_sync');
      await transitionStatus(uuid3, 'synced');
      await transitionStatus(uuid4, 'pending_sync');
      await transitionStatus(uuid4, 'error');

      const emp123Expenses = await getExpensesByEmployee(123);
      const statuses = emp123Expenses.map(e => e.status);
      expect(statuses).toContain('draft');
      expect(statuses).toContain('pending_sync');
      expect(statuses).toContain('synced');
      expect(statuses).toContain('error');
    });
  });

  describe('getPendingSyncCount', () => {
    it('counts expenses with status pending_sync', async () => {
      await createTestExpense(123);
      const uuid2 = await createTestExpense(123);
      const uuid3 = await createTestExpense(123);
      const uuid4 = await createTestExpense(123);
      const uuid5 = await createTestExpense(123);

      await transitionStatus(uuid2, 'pending_sync');
      await transitionStatus(uuid3, 'pending_sync');
      await transitionStatus(uuid4, 'pending_sync');
      await transitionStatus(uuid4, 'synced');
      await transitionStatus(uuid5, 'pending_sync');
      await transitionStatus(uuid5, 'error');

      const count = await getPendingSyncCount();
      expect(count).toBe(2);
    });

    it('returns 0 when no pending_sync expenses', async () => {
      await createTestExpense(123);
      const uuid2 = await createTestExpense(123);
      await transitionStatus(uuid2, 'pending_sync');
      await transitionStatus(uuid2, 'synced');

      const count = await getPendingSyncCount();
      expect(count).toBe(0);
    });

    it('returns 0 when no expenses exist', async () => {
      const count = await getPendingSyncCount();
      expect(count).toBe(0);
    });
  });

  describe('Combined Filtering', () => {
    it('correctly filters by status and employee separately', async () => {
      await createTestExpense(123, 100);
      const uuid2 = await createTestExpense(123, 200);
      await createTestExpense(456, 300);
      const uuid4 = await createTestExpense(456, 400);

      await transitionStatus(uuid2, 'pending_sync');
      await transitionStatus(uuid4, 'pending_sync');

      const emp123Draft = await getExpensesByEmployee(123);
      const draftExpenses = await getExpensesByStatus('draft');
      const emp123Filtered = emp123Draft.filter((e) => e.status === 'draft');
      const draftFiltered = draftExpenses.filter((e) => e.employee_id === 123);

      expect(emp123Filtered).toHaveLength(1);
      expect(draftFiltered).toHaveLength(1);
      expect(emp123Filtered[0].device_uuid).toBe(draftFiltered[0].device_uuid);
    });
  });
});
