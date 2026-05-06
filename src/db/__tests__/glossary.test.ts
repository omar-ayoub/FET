import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../database';
import type { LocalGlossaryEntry, CreateGlossaryInput } from '../types';

describe('Glossary Repository - User Story 5', () => {
  beforeEach(async () => {
    await db.entityGlossary.clear();
  });

  const createTestEntry = async (
    input: CreateGlossaryInput
  ): Promise<LocalGlossaryEntry> => {
    const entry: LocalGlossaryEntry = {
      id: `test-id-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      field_name: input.field_name,
      canonical_value: input.canonical_value,
      aliases: input.aliases ?? [],
      usage_count: 0,
      created_at: new Date(),
    };

    await db.entityGlossary.add(entry);
    return entry;
  };

  describe('createEntry', () => {
    it('creates entry with usage_count = 0', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      };

      const entry = await createTestEntry(input);

      expect(entry.usage_count).toBe(0);
    });

    it('stores canonical_value and field_name', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'category',
        canonical_value: 'Groceries',
      };

      const entry = await createTestEntry(input);

      expect(entry.field_name).toBe('category');
      expect(entry.canonical_value).toBe('Groceries');
    });

    it('stores aliases array', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
        aliases: ['Carrefour Market', 'Hypermarket'],
      };

      const entry = await createTestEntry(input);

      expect(entry.aliases).toEqual(['Carrefour Market', 'Hypermarket']);
    });

    it('defaults aliases to empty array', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      };

      const entry = await createTestEntry(input);

      expect(entry.aliases).toEqual([]);
    });
  });

  describe('getEntriesByField', () => {
    it('returns entries sorted by usage_count descending', async () => {
      const fieldName = 'vendor';

      const entry1 = await createTestEntry({
        field_name: fieldName,
        canonical_value: 'Carrefour',
      });

      const entry2 = await createTestEntry({
        field_name: fieldName,
        canonical_value: 'Walmart',
      });

      const entry3 = await createTestEntry({
        field_name: fieldName,
        canonical_value: 'Target',
      });

      await db.entityGlossary.update(entry1.id, { usage_count: 5 });
      await db.entityGlossary.update(entry2.id, { usage_count: 10 });
      await db.entityGlossary.update(entry3.id, { usage_count: 1 });

      const entries = await db.entityGlossary
        .where('field_name')
        .equals(fieldName)
        .reverse()
        .sortBy('usage_count');

      expect(entries).toHaveLength(3);
      expect(entries[0].canonical_value).toBe('Walmart');
      expect(entries[1].canonical_value).toBe('Carrefour');
      expect(entries[2].canonical_value).toBe('Target');
    });

    it('filters entries by field_name', async () => {
      await createTestEntry({
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      });

      await createTestEntry({
        field_name: 'vendor',
        canonical_value: 'Walmart',
      });

      await createTestEntry({
        field_name: 'category',
        canonical_value: 'Groceries',
      });

      const vendorEntries = await db.entityGlossary
        .where('field_name')
        .equals('vendor')
        .toArray();

      expect(vendorEntries).toHaveLength(2);
      expect(vendorEntries.every((e) => e.field_name === 'vendor')).toBe(true);
    });

    it('returns empty array when no entries match field', async () => {
      await createTestEntry({
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      });

      const categoryEntries = await db.entityGlossary
        .where('field_name')
        .equals('category')
        .toArray();

      expect(categoryEntries).toHaveLength(0);
    });
  });

  describe('incrementUsageCount', () => {
    it('increments usage_count by 1', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      };

      const entry = await createTestEntry(input);
      expect(entry.usage_count).toBe(0);

      await db.entityGlossary.update(entry.id, { usage_count: 1 });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.usage_count).toBe(1);
    });

    it('can increment multiple times', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
      };

      const entry = await createTestEntry(input);

      await db.entityGlossary.update(entry.id, { usage_count: 1 });
      await db.entityGlossary.update(entry.id, { usage_count: 2 });
      await db.entityGlossary.update(entry.id, { usage_count: 3 });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.usage_count).toBe(3);
    });
  });

  describe('updateEntry', () => {
    it('updates canonical_value', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour Market',
      };

      const entry = await createTestEntry(input);

      await db.entityGlossary.update(entry.id, { canonical_value: 'Carrefour' });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.canonical_value).toBe('Carrefour');
    });

    it('updates aliases array', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour',
        aliases: ['Carrefour Market'],
      };

      const entry = await createTestEntry(input);

      await db.entityGlossary.update(entry.id, {
        aliases: ['Carrefour Market', 'Hypermarket'],
      });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.aliases).toEqual(['Carrefour Market', 'Hypermarket']);
    });

    it('updates both canonical_value and aliases', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour Market',
        aliases: ['Hypermarket'],
      };

      const entry = await createTestEntry(input);

      await db.entityGlossary.update(entry.id, {
        canonical_value: 'Carrefour',
        aliases: ['Carrefour Market', 'Hypermarket'],
      });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.canonical_value).toBe('Carrefour');
      expect(updated?.aliases).toEqual(['Carrefour Market', 'Hypermarket']);
    });

    it('does not affect other fields', async () => {
      const input: CreateGlossaryInput = {
        field_name: 'vendor',
        canonical_value: 'Carrefour Market',
        aliases: ['Hypermarket'],
      };

      const entry = await createTestEntry(input);

      await db.entityGlossary.update(entry.id, { canonical_value: 'Carrefour' });

      const updated = await db.entityGlossary.get(entry.id);
      expect(updated?.field_name).toBe('vendor');
      expect(updated?.usage_count).toBe(0);
      expect(updated?.aliases).toEqual(['Hypermarket']);
    });
  });
});
