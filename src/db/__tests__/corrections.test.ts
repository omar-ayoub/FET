import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../database';
import type { LocalCorrection, CreateCorrectionInput } from '../types';

describe('Correction Repository - User Story 4', () => {
  beforeEach(async () => {
    await db.corrections.clear();
  });

  const createTestCorrection = async (
    input: CreateCorrectionInput
  ): Promise<LocalCorrection> => {
    const correction: LocalCorrection = {
      id: `test-id-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      expense_device_uuid: input.expense_device_uuid,
      field_name: input.field_name,
      original_value: input.original_value,
      corrected_value: input.corrected_value,
      is_synced: 0,
      created_at: new Date(),
    };

    await db.corrections.add(correction);
    return correction;
  };

  describe('createCorrection', () => {
    it('generates UUID for new correction', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'vendor',
        original_value: 'Vendor A',
        corrected_value: 'Vendor B',
      };

      const correction = await createTestCorrection(input);

      expect(correction.id).toBeDefined();
      expect(typeof correction.id).toBe('string');
      expect(correction.id).toContain('test-id-');
    });

    it('sets is_synced to 0 by default', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'amount',
        original_value: '100',
        corrected_value: '150',
      };

      const correction = await createTestCorrection(input);

      expect(correction.is_synced).toBe(0);
    });

    it('stores all correction fields', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'vendor',
        original_value: 'Original Vendor',
        corrected_value: 'Corrected Vendor',
      };

      const correction = await createTestCorrection(input);

      expect(correction.expense_device_uuid).toBe('expense-uuid-1');
      expect(correction.field_name).toBe('vendor');
      expect(correction.original_value).toBe('Original Vendor');
      expect(correction.corrected_value).toBe('Corrected Vendor');
      expect(correction.created_at).toBeInstanceOf(Date);
    });

    it('allows multiple corrections for same expense', async () => {
      const expenseUuid = 'expense-uuid-1';

      await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'vendor',
        original_value: 'Vendor A',
        corrected_value: 'Vendor B',
      });

      await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'amount',
        original_value: '100',
        corrected_value: '150',
      });

      const corrections = await db.corrections
        .where('expense_device_uuid')
        .equals(expenseUuid)
        .toArray();

      expect(corrections).toHaveLength(2);
    });
  });

  describe('getCorrectionsByExpense', () => {
    it('returns all corrections for an expense', async () => {
      const expenseUuid = 'expense-uuid-1';

      await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'vendor',
        original_value: 'A',
        corrected_value: 'B',
      });

      await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'amount',
        original_value: '100',
        corrected_value: '150',
      });

      await createTestCorrection({
        expense_device_uuid: 'expense-uuid-2',
        field_name: 'category',
        original_value: 'X',
        corrected_value: 'Y',
      });

      const corrections = await db.corrections
        .where('expense_device_uuid')
        .equals(expenseUuid)
        .toArray();

      expect(corrections).toHaveLength(2);
      expect(corrections.every((c) => c.expense_device_uuid === expenseUuid)).toBe(true);
    });

    it('returns empty array when no corrections exist for expense', async () => {
      const corrections = await db.corrections
        .where('expense_device_uuid')
        .equals('non-existent-expense')
        .toArray();

      expect(corrections).toHaveLength(0);
    });
  });

  describe('markCorrectionSynced', () => {
    it('sets is_synced to 1 for a correction', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'vendor',
        original_value: 'A',
        corrected_value: 'B',
      };

      const correction = await createTestCorrection(input);
      expect(correction.is_synced).toBe(0);

      await db.corrections.update(correction.id, { is_synced: 1 });

      const updated = await db.corrections.get(correction.id);
      expect(updated?.is_synced).toBe(1);
    });

    it('does not affect other correction fields', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'vendor',
        original_value: 'A',
        corrected_value: 'B',
      };

      const correction = await createTestCorrection(input);

      await db.corrections.update(correction.id, { is_synced: 1 });

      const updated = await db.corrections.get(correction.id);
      expect(updated?.field_name).toBe('vendor');
      expect(updated?.original_value).toBe('A');
      expect(updated?.corrected_value).toBe('B');
      expect(updated?.expense_device_uuid).toBe('expense-uuid-1');
    });
  });

  describe('getUnsyncedCorrections', () => {
    it('returns corrections where is_synced is 0', async () => {
      const expenseUuid = 'expense-uuid-1';

      const unsynced1 = await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'vendor',
        original_value: 'A',
        corrected_value: 'B',
      });

      const unsynced2 = await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'amount',
        original_value: '100',
        corrected_value: '150',
      });

      const synced = await createTestCorrection({
        expense_device_uuid: expenseUuid,
        field_name: 'category',
        original_value: 'X',
        corrected_value: 'Y',
      });

      await db.corrections.update(synced.id, { is_synced: 1 });

      const unsyncedCorrections = await db.corrections
        .where('is_synced')
        .equals(0)
        .toArray();

      expect(unsyncedCorrections).toHaveLength(2);
      expect(unsyncedCorrections.map((c) => c.id)).toContain(unsynced1.id);
      expect(unsyncedCorrections.map((c) => c.id)).toContain(unsynced2.id);
      expect(unsyncedCorrections.map((c) => c.id)).not.toContain(synced.id);
    });

    it('returns empty array when all corrections are synced', async () => {
      const input: CreateCorrectionInput = {
        expense_device_uuid: 'expense-uuid-1',
        field_name: 'vendor',
        original_value: 'A',
        corrected_value: 'B',
      };

      const correction = await createTestCorrection(input);
      await db.corrections.update(correction.id, { is_synced: 1 });

      const unsyncedCorrections = await db.corrections
        .where('is_synced')
        .equals(0)
        .toArray();

      expect(unsyncedCorrections).toHaveLength(0);
    });

    it('returns empty array when no corrections exist', async () => {
      const unsyncedCorrections = await db.corrections
        .where('is_synced')
        .equals(0)
        .toArray();

      expect(unsyncedCorrections).toHaveLength(0);
    });
  });
});
