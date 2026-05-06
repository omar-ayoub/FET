import { useState, useCallback, useRef } from 'react';
import { db } from '../db/database';
import { useAuth } from '../contexts/AuthContext';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { logger } from '../services/logger';
import type { LocalExpense, ExpenseStatus } from '../db/types';
import { uploadExpense, updateExpenseOnServer, batchCorrections, syncGlossary } from '../services/syncService';

export function useSyncService() {
  const { employee } = useAuth();
  const { sync_max_retries } = useClientConfig();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const syncInProgress = useRef(false);

  const triggerSync = useCallback(async () => {
    if (syncInProgress.current || !employee) return;

    syncInProgress.current = true;
    setIsSyncing(true);

    try {
      const pendingExpenses = await db.expenses
        .where('status')
        .equals('pending_sync')
        .and(e => !e.backoff_until || e.backoff_until <= new Date())
        .toArray();

      logger.info('sync', `Sync started — ${pendingExpenses.length} expense(s) pending`);

      const attempted: LocalExpense[] = [];

      for (const expense of pendingExpenses) {
        attempted.push(expense);

        try {
          // Use PUT for previously-synced expenses, POST for first-time uploads
          if (expense.synced_at) {
            logger.info('sync', 'Updating expense (PUT)', { deviceUuid: expense.device_uuid });
            await updateExpenseOnServer(expense);
          } else {
            await uploadExpense(expense);
          }
          await db.expenses.update(expense.device_uuid, {
            status: 'synced' as ExpenseStatus,
            synced_at: new Date(),
          });
          logger.info('sync', 'Expense synced', { deviceUuid: expense.device_uuid });
        } catch (error: any) {
          if (error.status === 401) {
            logger.error('sync', 'Auth expired — aborting sync');
            await revertSyncingExpenses(attempted);
            break;
          }

          if (!expense.synced_at && error.status === 409) {
            await db.expenses.update(expense.device_uuid, {
              status: 'synced' as ExpenseStatus,
              synced_at: new Date(),
            });
            logger.info('sync', 'Expense already on server (409) — treated as synced', { deviceUuid: expense.device_uuid });
            continue;
          }

          const newRetryCount = expense.retry_count + 1;
          const reason = error.message || 'Unknown error';
          logger.error('sync', `Sync failed (attempt ${newRetryCount}/${sync_max_retries})`, { deviceUuid: expense.device_uuid, reason });

          if (newRetryCount >= sync_max_retries) {
            await db.expenses.update(expense.device_uuid, {
              status: 'permanently_failed' as ExpenseStatus,
              retry_count: newRetryCount,
              last_failed_at: new Date(),
              failure_reason: reason,
            });
          } else {
            const backoffSeconds = Math.min(30 * Math.pow(2, newRetryCount - 1), 300);
            await db.expenses.update(expense.device_uuid, {
              status: 'error' as ExpenseStatus,
              retry_count: newRetryCount,
              backoff_until: new Date(Date.now() + backoffSeconds * 1000),
              last_failed_at: new Date(),
              failure_reason: reason,
            });
          }
        }
      }

      await batchCorrections();
      await syncGlossary();

      setLastSyncedAt(new Date());
    } finally {
      setIsSyncing(false);
      syncInProgress.current = false;
    }
  }, [employee, sync_max_retries]);

  async function revertSyncingExpenses(expenses: LocalExpense[]): Promise<void> {
    for (const expense of expenses) {
      await db.expenses.update(expense.device_uuid, {
        status: 'pending_sync' as ExpenseStatus,
      });
    }
  }

  return { isSyncing, lastSyncedAt, triggerSync };
}
