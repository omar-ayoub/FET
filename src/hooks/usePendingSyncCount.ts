import { useLiveQuery } from 'dexie-react-hooks';
import { getPendingSyncCount } from '../db/expenses';

export function usePendingSyncCount(): number {
  const data = useLiveQuery(
    () => getPendingSyncCount(),
    []
  );

  return data ?? 0;
}
