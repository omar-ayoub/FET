import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useCameraCapture } from '../useCameraCapture';

vi.mock('../../db/expenses', () => ({
  getExpense: vi.fn(),
  updateExpense: vi.fn(),
}));

vi.mock('../../utils/imageCompression', () => ({
  compressImage: vi.fn(),
  convertHeicToJpeg: vi.fn(),
  COMPRESSION_OPTIONS: {
    maxSizeMB: 0.5,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/jpeg',
    initialQuality: 0.8,
  },
}));

import { getExpense, updateExpense } from '../../db/expenses';
import { compressImage, convertHeicToJpeg } from '../../utils/imageCompression';

const mockedGetExpense = vi.mocked(getExpense);
const mockedUpdateExpense = vi.mocked(updateExpense);
const mockedCompressImage = vi.mocked(compressImage);
const mockedConvertHeicToJpeg = vi.mocked(convertHeicToJpeg);

describe('useCameraCapture', () => {
  const mockExpenseUuid = 'test-expense-uuid';

  beforeEach(() => {
    vi.clearAllMocks();
    global.URL.createObjectURL = vi.fn((blob) => 'blob-url:https://example.com/image.jpg');
    global.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('initial state', () => {
    it('starts in empty state when no image exists', async () => {
      mockedGetExpense.mockResolvedValue(undefined);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
        expect(result.current.previewUrl).toBe(null);
        expect(result.current.error).toBe(null);
      });

      unmount();
    });

    it('starts in has-image state when image exists', async () => {
      const mockBlob = new Blob(['test-image'], { type: 'image/jpeg' });
      mockedGetExpense.mockResolvedValue({
        device_uuid: mockExpenseUuid,
        image_blob: mockBlob,
      } as any);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('has-image');
        expect(result.current.previewUrl).toBeTruthy();
        expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockBlob);
      });

      unmount();
      expect(global.URL.revokeObjectURL).toHaveBeenCalled();
    });
  });

  describe('state transitions', () => {
    it('transitions from previewing to empty on retake', async () => {
      mockedGetExpense.mockResolvedValue(undefined);
      const mockCompressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
      mockedCompressImage.mockResolvedValue(mockCompressedBlob);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
      });

      await act(async () => {
        const mockCaptureUrl = 'blob-url:https://example.com/compressed.jpg';
        mockedCompressImage.mockResolvedValue(mockCompressedBlob);
        (global.URL.createObjectURL as any).mockReturnValue(mockCaptureUrl);
        
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 10);
        });
      });

      await waitFor(() => {
        expect(result.current.state).toBe('previewing');
        expect(result.current.previewUrl).toBe(mockCaptureUrl);
      });

      act(() => {
        result.current.retakePhoto();
      });

      expect(result.current.state).toBe('empty');
      expect(result.current.previewUrl).toBe(null);
      expect(global.URL.revokeObjectURL).toHaveBeenCalledWith(mockCaptureUrl);

      unmount();
    });

    it('transitions from has-image to empty on remove', async () => {
      const mockBlob = new Blob(['test-image'], { type: 'image/jpeg' });
      mockedGetExpense.mockResolvedValue({
        device_uuid: mockExpenseUuid,
        image_blob: mockBlob,
      } as any);
      mockedUpdateExpense.mockResolvedValue(undefined);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('has-image');
      });

      await act(async () => {
        await result.current.removePhoto();
      });

      expect(mockedUpdateExpense).toHaveBeenCalledWith(mockExpenseUuid, { image_blob: null });
      expect(result.current.state).toBe('empty');

      unmount();
    });

    it('transitions from previewing to saved on confirm', async () => {
      mockedGetExpense.mockResolvedValue(undefined);
      const mockCompressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
      mockedCompressImage.mockResolvedValue(mockCompressedBlob);
      mockedUpdateExpense.mockResolvedValue(undefined);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
      });

      await act(async () => {
        const mockCaptureUrl = 'blob-url:https://example.com/compressed.jpg';
        mockedCompressImage.mockResolvedValue(mockCompressedBlob);
        (global.URL.createObjectURL as any).mockReturnValue(mockCaptureUrl);
        
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 10);
        });
      });

      await waitFor(() => {
        expect(result.current.state).toBe('previewing');
        expect(result.current.previewUrl).toBe(mockCaptureUrl);
      });

      await act(async () => {
        await result.current.confirmPhoto();
      });

      expect(mockedUpdateExpense).toHaveBeenCalledWith(mockExpenseUuid, {
        image_blob: mockCompressedBlob,
      });
      expect(result.current.state).toBe('has-image');

      unmount();
    });
  });

  describe('error handling', () => {
    it('sets error on storage quota exceeded', async () => {
      mockedGetExpense.mockResolvedValue(undefined);
      const mockCompressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
      mockedCompressImage.mockResolvedValue(mockCompressedBlob);
      const quotaError = new Error('QuotaExceeded');
      quotaError.name = 'QuotaExceededError';
      mockedUpdateExpense.mockRejectedValue(quotaError);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
      });

      await act(async () => {
        const mockCaptureUrl = 'blob-url:https://example.com/compressed.jpg';
        mockedCompressImage.mockResolvedValue(mockCompressedBlob);
        (global.URL.createObjectURL as any).mockReturnValue(mockCaptureUrl);
        
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 10);
        });
      });

      await waitFor(() => {
        expect(result.current.state).toBe('previewing');
      });

      await act(async () => {
        await result.current.confirmPhoto();
      });

      await waitFor(() => {
        expect(result.current.state).toBe('error');
        expect(result.current.error).toBe('camera.error.storage_full');
      });

      unmount();
    });
  });

  describe('HEIC handling', () => {
    it('converts HEIC files before compression', async () => {
      mockedGetExpense.mockResolvedValue(undefined);
      const mockJpegFile = new File(['jpeg'], 'test.jpg', { type: 'image/jpeg' });
      const mockCompressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
      mockedConvertHeicToJpeg.mockResolvedValue(mockJpegFile);
      mockedCompressImage.mockResolvedValue(mockCompressedBlob);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
      });

      await act(async () => {
        const mockCaptureUrl = 'blob-url:https://example.com/compressed.jpg';
        mockedCompressImage.mockResolvedValue(mockCompressedBlob);
        (global.URL.createObjectURL as any).mockReturnValue(mockCaptureUrl);
        
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 10);
        });
      });

      await waitFor(() => {
        expect(result.current.state).toBe('previewing');
      });

      expect(mockedConvertHeicToJpeg).toHaveBeenCalled();
      expect(mockedCompressImage).toHaveBeenCalledWith(mockJpegFile);

      unmount();
    });
  });

  describe('guards', () => {
    it('capturePhoto and selectPhoto are callable functions', async () => {
      mockedGetExpense.mockResolvedValue(undefined);

      const { result, unmount } = renderHook(() =>
        useCameraCapture({ expenseDeviceUuid: mockExpenseUuid })
      );

      await waitFor(() => {
        expect(result.current.state).toBe('empty');
      });

      expect(typeof result.current.capturePhoto).toBe('function');
      expect(typeof result.current.selectPhoto).toBe('function');

      unmount();
    });
  });
});
