import { db } from './database';
import { generateUUID } from './uuid';
import type { LocalGlossaryEntry, CreateGlossaryInput, UpdateGlossaryInput } from './types';

export async function createEntry(data: CreateGlossaryInput): Promise<string> {
  const id = generateUUID();

  const entry: LocalGlossaryEntry = {
    id,
    field_name: data.field_name,
    canonical_value: data.canonical_value,
    aliases: data.aliases ?? [],
    usage_count: 0,
    last_used_at: null,
    created_at: new Date(),
  };

  await db.entityGlossary.add(entry);
  return id;
}

export async function getEntriesByField(
  fieldName: string
): Promise<LocalGlossaryEntry[]> {
  const entries = await db.entityGlossary
    .where('field_name')
    .equals(fieldName)
    .sortBy('usage_count');
  return entries.reverse();
}

export async function incrementUsageCount(id: string): Promise<void> {
  const entry = await db.entityGlossary.get(id);
  if (entry) {
    await db.entityGlossary.update(id, {
      usage_count: entry.usage_count + 1,
    });
  }
}

export async function updateEntry(
  id: string,
  data: UpdateGlossaryInput
): Promise<void> {
  await db.entityGlossary.update(id, data as Partial<LocalGlossaryEntry>);
}
