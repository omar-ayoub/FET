import { db } from './database';

export async function purgeOldSyncedExpenses(purgeDays = 30): Promise<number> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - purgeDays);

  return await db.expenses
    .where('synced_at')
    .belowOrEqual(cutoff)
    .and((expense) => expense.status === 'synced')
    .delete();
}

export function startAutoPurge(purgeDays = 30): () => void {
  const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

  const purge = async () => {
    try {
      const count = await purgeOldSyncedExpenses(purgeDays);
      if (count > 0) {
        console.log(
          JSON.stringify({
            level: 'info',
            message: 'Auto-purge completed',
            deletedCount: count,
            timestamp: new Date().toISOString(),
          })
        );
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'Auto-purge failed',
          error: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString(),
        })
      );
    }
  };

  purge();
  const intervalId = setInterval(purge, PURGE_INTERVAL_MS);

  return () => {
    clearInterval(intervalId);
  };
}
