import { useSyncExternalStore } from 'react';
import { getLogEntries, subscribe, type LogEntry } from '../services/logger';

let snapshot: LogEntry[] = getLogEntries();

function getSnapshot(): LogEntry[] {
  const current = getLogEntries();
  if (current.length !== snapshot.length) {
    snapshot = current;
  }
  return snapshot;
}

export function useLogger(): LogEntry[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}
