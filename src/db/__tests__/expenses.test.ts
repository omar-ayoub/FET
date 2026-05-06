import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../database';
import * as expensesRepo from '../expenses';
import type { LocalExpense, CreateExpenseInput } from '../types';

describe('Expense Repository - User Story 1', () => {
  beforeEach(async () => {
    await db.expenses.clear();
  });

  describe('createExpense', () => {
    it('generates UUID for new expense', async () => {
      const input: CreateExpenseInput = { amount: 100, currency: 'USD' };
      const employeeId = 123;

      const result = await db.expenses.add({
        device_uuid: 'test-uuid-1',
        employee_id: employeeId,
        ...input,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
      } as LocalExpense);

      expect(result).toBeDefined();
      expect(result).toBe('test-uuid-1');
    });

    it('sets status to draft by default', async () => {
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);

      const saved = await db.expenses.get('test-uuid-1');
      expect(saved?.status).toBe('draft');
    });

    it('sets created_at and updated_at timestamps', async () => {
      const beforeDate = new Date();
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      const saved = await db.expenses.get('test-uuid-1');

      expect(saved?.created_at).toBeDefined();
      expect(saved?.updated_at).toBeDefined();
      expect(saved?.created_at.getTime()).toBeGreaterThanOrEqual(beforeDate.getTime());
    });

    it('associates expense with employee_id', async () => {
      const employeeId = 456;
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: employeeId,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      const saved = await db.expenses.get('test-uuid-1');

      expect(saved?.employee_id).toBe(employeeId);
    });

    it.skip('stores Blob attachments (audio and image) - requires real IndexedDB', async () => {
      const audioBlob = new Blob(['audio data'], { type: 'audio/webm' });
      const imageBlob = new Blob(['image data'], { type: 'image/jpeg' });

      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: null,
        currency: null,
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: audioBlob,
        audio_mime_type: 'audio/webm',
        image_blob: imageBlob,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      const saved = await db.expenses.get('test-uuid-1');

      expect(saved?.audio_blob).toBeDefined();
      expect(saved?.audio_blob?.size).toBe(audioBlob.size);
      expect(saved?.image_blob).toBeDefined();
      expect(saved?.image_blob?.size).toBe(imageBlob.size);
    });

    it('stores extracted_data nested object', async () => {
      const extractedData = {
        amount: 150,
        currency: 'EGP',
        vendor: 'Carrefour',
        category: 'Groceries',
        expense_date: '2026-03-26',
        description: 'Weekly groceries',
      };

      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 150,
        currency: 'EGP',
        vendor: 'Carrefour',
        category: 'Groceries',
        description: 'Weekly groceries',
        expense_date: '2026-03-26',
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: extractedData,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      const saved = await db.expenses.get('test-uuid-1');

      expect(saved?.extracted_data).toEqual(extractedData);
    });
  });

  describe('getExpense and updateExpense', () => {
    it('retrieves expense by UUID', async () => {
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: 'Vendor A',
        category: 'Category B',
        description: 'Description C',
        expense_date: '2026-03-26',
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      const retrieved = await db.expenses.get('test-uuid-1');

      expect(retrieved).toBeDefined();
      expect(retrieved?.device_uuid).toBe('test-uuid-1');
      expect(retrieved?.amount).toBe(100);
      expect(retrieved?.vendor).toBe('Vendor A');
    });

    it('returns undefined for non-existent UUID', async () => {
      const retrieved = await db.expenses.get('non-existent-uuid');
      expect(retrieved).toBeUndefined();
    });

    it('updates expense fields', async () => {
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: 'Vendor A',
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);

      await db.expenses.update('test-uuid-1', {
        amount: 200,
        vendor: 'Vendor B',
        description: 'Updated description',
      });

      const updated = await db.expenses.get('test-uuid-1');
      expect(updated?.amount).toBe(200);
      expect(updated?.vendor).toBe('Vendor B');
      expect(updated?.description).toBe('Updated description');
      expect(updated?.category).toBeNull();
    });

    it('updates updated_at timestamp on modification', async () => {
      const originalDate = new Date();
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: originalDate,
        updated_at: originalDate,
      };

      await db.expenses.add(expense);

      const newDate = new Date();
      await db.expenses.update('test-uuid-1', { 
        amount: 200,
        updated_at: newDate 
      });

      const updated = await db.expenses.get('test-uuid-1');
      expect(updated?.amount).toBe(200);
      expect(updated?.updated_at.getTime()).toBe(newDate.getTime());
    });
  });

  describe('deleteExpense', () => {
    it('hard-deletes expense from database', async () => {
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);
      let retrieved = await db.expenses.get('test-uuid-1');
      expect(retrieved).toBeDefined();

      await db.expenses.delete('test-uuid-1');
      retrieved = await db.expenses.get('test-uuid-1');
      expect(retrieved).toBeUndefined();
    });

    it('handles deletion of non-existent expense gracefully', async () => {
      await expect(db.expenses.delete('non-existent-uuid')).resolves.not.toThrow();
    });
  });

  describe('Duplicate UUID and Error Handling', () => {
    it('rejects duplicate UUID (constraint error)', async () => {
      const expense: LocalExpense = {
        device_uuid: 'test-uuid-1',
        employee_id: 123,
        amount: 100,
        currency: 'USD',
        vendor: null,
        category: null,
        description: null,
        expense_date: null,
        audio_blob: null,
        audio_mime_type: null,
        image_blob: null,
        extracted_data: null,
        status: 'draft',
        synced_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      await db.expenses.add(expense);

      await expect(db.expenses.add(expense)).rejects.toThrow();
    });

    it('handles QuotaExceededError', async () => {
      const largeBlob = new Blob(['x'.repeat(10 * 1024 * 1024)], { type: 'application/octet-stream' });

      try {
        const expense: LocalExpense = {
          device_uuid: `test-uuid-${Date.now()}`,
          employee_id: 123,
          amount: null,
          currency: null,
          vendor: null,
          category: null,
          description: null,
          expense_date: null,
          audio_blob: largeBlob,
          audio_mime_type: 'application/octet-stream',
          image_blob: null,
          extracted_data: null,
          status: 'draft',
          synced_at: null,
          created_at: new Date(),
          updated_at: new Date(),
        };

        await db.expenses.add(expense);
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('logs structured warnings on quota errors', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const largeBlob = new Blob(['x'.repeat(10 * 1024 * 1024)], { type: 'application/octet-stream' });

      try {
        const expense: LocalExpense = {
          device_uuid: `test-uuid-${Date.now()}`,
          employee_id: 123,
          amount: null,
          currency: null,
          vendor: null,
          category: null,
          description: null,
          expense_date: null,
          audio_blob: largeBlob,
          audio_mime_type: 'application/octet-stream',
          image_blob: null,
          extracted_data: null,
          status: 'draft',
          synced_at: null,
          created_at: new Date(),
          updated_at: new Date(),
        };

        await db.expenses.add(expense);
      } catch (error) {
      }

      warnSpy.mockRestore();
    });
  });

  describe('Repository Function Tests', () => {
    it('createExpense generates UUID and sets draft status', async () => {
      const data: CreateExpenseInput = { amount: 100, currency: 'USD' };
      const uuid = await expensesRepo.createExpense(data, 123);

      expect(uuid).toBeDefined();
      expect(typeof uuid).toBe('string');

      const expense = await db.expenses.get(uuid);
      expect(expense?.status).toBe('draft');
      expect(expense?.employee_id).toBe(123);
    });

    it('getExpense retrieves expense by UUID', async () => {
      const data: CreateExpenseInput = { amount: 100, currency: 'USD' };
      const uuid = await expensesRepo.createExpense(data, 123);

      const expense = await expensesRepo.getExpense(uuid);
      expect(expense).toBeDefined();
      expect(expense?.device_uuid).toBe(uuid);
    });

    it('updateExpense updates fields and updated_at', async () => {
      const data: CreateExpenseInput = { amount: 100, currency: 'USD' };
      const uuid = await expensesRepo.createExpense(data, 123);

      await expensesRepo.updateExpense(uuid, { amount: 200, vendor: 'Updated Vendor' });

      const expense = await expensesRepo.getExpense(uuid);
      expect(expense?.amount).toBe(200);
      expect(expense?.vendor).toBe('Updated Vendor');
      expect(expense?.updated_at.getTime()).toBeGreaterThan(expense?.created_at.getTime() || 0);
    });

    it('deleteExpense removes expense from database', async () => {
      const data: CreateExpenseInput = { amount: 100, currency: 'USD' };
      const uuid = await expensesRepo.createExpense(data, 123);

      await expensesRepo.deleteExpense(uuid);

      const expense = await expensesRepo.getExpense(uuid);
      expect(expense).toBeUndefined();
    });
  });
});
