import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { db } from '../../db/database';
import { useSyncService } from '../useSyncService';
import type { LocalExpense, ExpenseStatus } from '../db/types';

vi.mock('../../services/syncService', () => ({
  uploadExpense: vi.fn().mockRejectedValue({ status: 409, message: 'Conflict' }),
  updateExpenseOnServer: vi.fn(),
  batchCorrections: vi.fn(),
  syncGlossary: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ employee: { id: 42, name: 'Test', is_admin: false }, token: 'tok', isAuthenticated: true }),
}));

import { uploadExpense } from '../../services/syncService';

function makeExpense(overrides: Partial<LocalExpense> = {}): LocalExpense {
  return {
    device_uuid: 'test-uuid-409',
    employee_id: 42,
    amount: 100,
    currency: 'EGP',
    vendor: 'Test Vendor',
    category: 'food_beverage',
    description: null,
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
    ...overrides,
  };
}

describe('useSyncService — 409 handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('treats 409 on POST as success and marks expense synced', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense = makeExpense({ synced_at: null });
    const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(1 as any);
    vi.spyOn(db.expenses, 'where').mockReturnValue({
      equals: vi.fn().mockReturnValue({
        and: vi.fn().mockReturnValue({
          toArray: vi.fn().mockResolvedValue([mockExpense]),
        }),
      }),
    } as any);

    await act(async () => {
      await result.current.triggerSync();
    });

    expect(uploadExpense).toHaveBeenCalledWith(mockExpense);

    expect(dbUpdateSpy).toHaveBeenCalledWith(
      'test-uuid-409',
      expect.objectContaining({
        status: 'synced',
        synced_at: expect.any(Date),
      })
    );
  });

  it('does not increment retry_count on 409', async () => {
    const { result } = renderHook(() => useSyncService());

    const mockExpense = makeExpense({ synced_at: null, retry_count: 3 });
    const dbUpdateSpy = vi.spyOn(db.expenses, 'update').mockResolvedValue(1 as any);
    vi.spyOn(db.expenses, 'where').mockReturnValue({
      equals: vi.fn().mockReturnValue({
        and: vi.fn().mockReturnValue({
          toArray: vi.fn().mockResolvedValue([mockExpense]),
        }),
      }),
    } as any);

    await act(async () => {
      await result.current.triggerSync();
    });

    const syncedCall = dbUpdateSpy.mock.calls.find(
      (call: any[]) => call[0] === 'test-uuid-409' && call[1]?.status === 'synced'
    );
    expect(syncedCall).toBeDefined();
    expect(syncedCall![1]).not.toHaveProperty('retry_count');
  });
});
