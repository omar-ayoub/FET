import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { createEntry, incrementUsageCount } from '../db/glossary';

export function useGlossary(fieldName: string) {
  const data = useLiveQuery(
    async () => {
      const entries = await db.entityGlossary
        .where('field_name')
        .equals(fieldName)
        .sortBy('usage_count');
      return entries.reverse();
    },
    [fieldName]
  );

  const isLoading = data === undefined;

  return {
    entries: data ?? [],
    isLoading,
    create: createEntry,
    incrementUsage: incrementUsageCount,
  };
}
