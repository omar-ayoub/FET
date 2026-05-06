import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { createCorrection, markCorrectionSynced } from '../db/corrections';

export function useCorrections(expenseDeviceUuid: string) {
  const data = useLiveQuery(
    () =>
      db.corrections
        .where('expense_device_uuid')
        .equals(expenseDeviceUuid)
        .toArray(),
    [expenseDeviceUuid]
  );

  const isLoading = data === undefined;

  return {
    corrections: data ?? [],
    isLoading,
    create: createCorrection,
    markSynced: markCorrectionSynced,
  };
}
