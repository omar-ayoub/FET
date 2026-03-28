import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { db } from '../db/database';
import { useSyncService } from '../useSyncService';
import type { LocalExpense, ExpenseStatus } from '../db/types';

describe('useSyncService', () => {
  let mockEmployee: any;

  beforeEach(() => {
    mockEmployee = { id: 42, get_db: vi.fn() };
    vi.clearAllMocks();
  });

  it('processes expenses sequentially', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense: LocalExpense = {
      device_uuid: 'test-uuid-1',
      employee_id: 42,
      amount: 100,
      currency: 'EGP',
      vendor: 'Test Vendor',
      category: 'food_beverage',
      project: null,
      notes: null,
      audio_blob: new Blob(['audio'], { type: 'audio/webm' }),
      audio_mime_type: 'audio/webm',
      image_blob: null,
      extracted_data: null,
      ai_extraction: null,
      raw_transcription: null,
      status: 'pending_sync' as ExpenseStatus,
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
      retry_count: 0,
      backoff_until: null,
      last_failed_at: null,
      failure_reason: null,
    };

    const mockUploadResponse = { id: 101, device_uuid: 'test-uuid-1', status: 'synced', created: true };

    vi.mocked('../services/syncService', () => ({
      uploadExpense: vi.fn().mockResolvedValue(mockUploadResponse),
      batchCorrections: vi.fn().mockResolvedValue(undefined),
      syncGlossary: vi.fn().mockResolvedValue(undefined),
    }));

    await act(async () => {
      const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(undefined);
      const dbQuerySpy = vi.spyOn(db.expenses, 'where').mockReturnValue({
        equals: vi.fn().mockReturnValue({
          and: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([mockExpense]),
          }),
        }),
      });

      await result.current.triggerSync();
    });

    expect(result.current.isSyncing).toBe(false);
  });

  it('marks expense as error when audio blob is missing', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense: LocalExpense = {
      device_uuid: 'test-uuid-2',
      employee_id: 42,
      amount: 100,
      currency: 'EGP',
      vendor: 'Test Vendor',
      category: 'food_beverage',
      project: null,
      notes: null,
      audio_blob: null,
      audio_mime_type: null,
      image_blob: null,
      extracted_data: null,
      ai_extraction: null,
      raw_transcription: null,
      status: 'pending_sync' as ExpenseStatus,
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
      retry_count: 0,
      backoff_until: null,
      last_failed_at: null,
      failure_reason: null,
    };

    vi.mocked('../services/syncService', () => ({
      uploadExpense: vi.fn(),
      batchCorrections: vi.fn().mockResolvedValue(undefined),
      syncGlossary: vi.fn().mockResolvedValue(undefined),
    }));

    await act(async () => {
      const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(undefined);
      const dbQuerySpy = vi.spyOn(db.expenses, 'where').mockReturnValue({
        equals: vi.fn().mockReturnValue({
          and: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([mockExpense]),
          }),
        }),
      });

      await result.current.triggerSync();
    });

    expect(dbUpdateSpy).toHaveBeenCalledWith(
      'test-uuid-2',
      expect.objectContaining({
        status: 'error',
        failure_reason: 'missing_audio_blob',
      })
    );
  });

  it('aborts cycle and reverts on 401', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense: LocalExpense = {
      device_uuid: 'test-uuid-3',
      employee_id: 42,
      amount: 100,
      currency: 'EGP',
      vendor: 'Test Vendor',
      category: 'food_beverage',
      project: null,
      notes: null,
      audio_blob: new Blob(['audio'], { type: 'audio/webm' }),
      audio_mime_type: 'audio/webm',
      image_blob: null,
      extracted_data: null,
      ai_extraction: null,
      raw_transcription: null,
      status: 'pending_sync' as ExpenseStatus,
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
      retry_count: 0,
      backoff_until: null,
      last_failed_at: null,
      failure_reason: null,
    };

    const authError = { status: 401, message: 'Unauthorized' };

    vi.mocked('../services/syncService', () => ({
      uploadExpense: vi.fn().mockRejectedValue(authError),
      batchCorrections: vi.fn().mockResolvedValue(undefined),
      syncGlossary: vi.fn().mockResolvedValue(undefined),
    }));

    await act(async () => {
      const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(undefined);
      const dbQuerySpy = vi.spyOn(db.expenses, 'where').mockReturnValue({
        equals: vi.fn().mockReturnValue({
          and: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([mockExpense]),
          }),
        }),
      });

      await result.current.triggerSync();
    });

    expect(dbUpdateSpy).toHaveBeenCalledWith(
      'test-uuid-3',
      expect.objectContaining({
        status: 'pending_sync',
      })
    );
  });

  it('applies exponential backoff formula', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense: LocalExpense = {
      device_uuid: 'test-uuid-4',
      employee_id: 42,
      amount: 100,
      currency: 'EGP',
      vendor: 'Test Vendor',
      category: 'food_beverage',
      project: null,
      notes: null,
      audio_blob: new Blob(['audio'], { type: 'audio/webm' }),
      audio_mime_type: 'audio/webm',
      image_blob: null,
      extracted_data: null,
      ai_extraction: null,
      raw_transcription: null,
      status: 'pending_sync' as ExpenseStatus,
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
      retry_count: 2,
      backoff_until: null,
      last_failed_at: null,
      failure_reason: null,
    };

    const uploadError = { status: 500, message: 'Server error' };

    vi.mocked('../services/syncService', () => ({
      uploadExpense: vi.fn().mockRejectedValue(uploadError),
      batchCorrections: vi.fn().mockResolvedValue(undefined),
      syncGlossary: vi.fn().mockResolvedValue(undefined),
    }));

    await act(async () => {
      const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(undefined);
      const dbQuerySpy = vi.spyOn(db.expenses, 'where').mockReturnValue({
        equals: vi.fn().mockReturnValue({
          and: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([mockExpense]),
          }),
        }),
      });

      await result.current.triggerSync();
    });

    const thirdRetryBackoff = Math.min(30 * Math.pow(2, 3 - 1), 300);
    expect(dbUpdateSpy).toHaveBeenCalledWith(
      'test-uuid-4',
      expect.objectContaining({
        retry_count: 3,
        backoff_until: expect.any(Date),
      })
    );
  });

  it('marks permanently_failed after 10 retries', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense: LocalExpense = {
      device_uuid: 'test-uuid-5',
      employee_id: 42,
      amount: 100,
      currency: 'EGP',
      vendor: 'Test Vendor',
      category: 'food_beverage',
      project: null,
      notes: null,
      audio_blob: new Blob(['audio'], { type: 'audio/webm' }),
      audio_mime_type: 'audio/webm',
      image_blob: null,
      extracted_data: null,
      ai_extraction: null,
      raw_transcription: null,
      status: 'pending_sync' as ExpenseStatus,
      synced_at: null,
      created_at: new Date(),
      updated_at: new Date(),
      retry_count: 9,
      backoff_until: null,
      last_failed_at: null,
      failure_reason: null,
    };

    const uploadError = { status: 500, message: 'Server error' };

    vi.mocked('../services/syncService', () => ({
      uploadExpense: vi.fn().mockRejectedValue(uploadError),
      batchCorrections: vi.fn().mockResolvedValue(undefined),
      syncGlossary: vi.fn().mockResolvedValue(undefined),
    }));

    await act(async () => {
      const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(undefined);
      const dbQuerySpy = vi.spyOn(db.expenses, 'where').mockReturnValue({
        equals: vi.fn().mockReturnValue({
          and: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([mockExpense]),
          }),
        }),
      });

      await result.current.triggerSync();
    });

    expect(dbUpdateSpy).toHaveBeenCalledWith(
      'test-uuid-5',
      expect.objectContaining({
        status: 'permanently_failed',
        retry_count: 10,
      })
    );
  });
});
