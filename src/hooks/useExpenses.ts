import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { ExpenseStatus } from '../db/types';
import { createExpense, updateExpense, deleteExpense, transitionStatus } from '../db/expenses';

export function useExpenses(options?: {
  status?: ExpenseStatus;
  employeeId?: number;
}) {
  const data = useLiveQuery(
    async () => {
      const collection = db.expenses.orderBy('created_at').reverse();

      if (options?.status && options?.employeeId !== undefined) {
        const byStatus = await db.expenses.where('status').equals(options.status).toArray();
        return byStatus.filter(exp => exp.employee_id === options.employeeId).sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
      }

      if (options?.status) {
        return await db.expenses.where('status').equals(options.status).reverse().sortBy('created_at');
      }

      if (options?.employeeId !== undefined) {
        return await db.expenses.where('employee_id').equals(options.employeeId).reverse().sortBy('created_at');
      }

      return await collection.toArray();
    },
    [options?.status, options?.employeeId]
  );

  const isLoading = data === undefined;

  return {
    expenses: data ?? [],
    isLoading,
    create: createExpense,
    update: updateExpense,
    remove: deleteExpense,
    transitionStatus,
  };
}

export function useExpense(deviceUuid: string) {
  const data = useLiveQuery(
    () => db.expenses.get(deviceUuid),
    [deviceUuid]
  );

  const isLoading = data === undefined;

  return {
    expense: data,
    isLoading,
  };
}
