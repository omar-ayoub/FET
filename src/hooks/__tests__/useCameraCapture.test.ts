import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor, render } from '@testing-library/react';
import React, { useImperativeHandle, forwardRef } from 'react';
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

type HookResult = ReturnType<typeof useCameraCapture>;

const Harness = forwardRef<{ current: HookResult }, { uuid: string }>(({ uuid }, ref) => {
  const cap = useCameraCapture({ expenseDeviceUuid: uuid });
  useImperativeHandle(ref, () => ({ current: cap }), [cap]);
  return React.createElement(
    'div',
    null,
    React.createElement('input', { ref: cap.cameraInputRef, type: 'file', 'data-testid': 'cam' }),
    React.createElement('input', { ref: cap.galleryInputRef, type: 'file', 'data-testid': 'gal' }),
  );
});

function renderCamera(uuid: string) {
  const ref = React.createRef<{ current: HookResult }>();
  const utils = render(React.createElement(Harness, { uuid, ref }));
  return {
    get current() { return ref.current!.current; },
    ...utils,
  };
}

async function selectFile(container: HTMLElement, testid: 'cam' | 'gal', file: File) {
  const input = container.querySelector(`[data-testid="${testid}"]`) as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 0));
  });
}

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
      const mockCaptureUrl = 'blob-url:https://example.com/compressed.jpg';
      (global.URL.createObjectURL as any).mockReturnValue(mockCaptureUrl);

      const cap = renderCamera(mockExpenseUuid);
      await waitFor(() => expect(cap.current.state).toBe('empty'));

      await selectFile(cap.container, 'cam', new File(['x'], 'p.jpg', { type: 'image/jpeg' }));
      await waitFor(() => {
        expect(cap.current.state).toBe('previewing');
        expect(cap.current.previewUrl).toBe(mockCaptureUrl);
      });

      act(() => { cap.current.retakePhoto(); });

      expect(cap.current.state).toBe('empty');
      expect(cap.current.previewUrl).toBe(null);
      expect(global.URL.revokeObjectURL).toHaveBeenCalledWith(mockCaptureUrl);
      cap.unmount();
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
      (global.URL.createObjectURL as any).mockReturnValue('blob-url:cap.jpg');

      const cap = renderCamera(mockExpenseUuid);
      await waitFor(() => expect(cap.current.state).toBe('empty'));

      await selectFile(cap.container, 'cam', new File(['x'], 'p.jpg', { type: 'image/jpeg' }));
      await waitFor(() => expect(cap.current.state).toBe('previewing'));

      await act(async () => { await cap.current.confirmPhoto(); });

      expect(mockedUpdateExpense).toHaveBeenCalledWith(mockExpenseUuid, {
        image_blob: mockCompressedBlob,
      });
      expect(cap.current.state).toBe('has-image');
      cap.unmount();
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
      (global.URL.createObjectURL as any).mockReturnValue('blob-url:cap.jpg');

      const cap = renderCamera(mockExpenseUuid);
      await waitFor(() => expect(cap.current.state).toBe('empty'));

      await selectFile(cap.container, 'cam', new File(['x'], 'p.jpg', { type: 'image/jpeg' }));
      await waitFor(() => expect(cap.current.state).toBe('previewing'));

      await act(async () => { await cap.current.confirmPhoto(); });

      await waitFor(() => {
        expect(cap.current.state).toBe('error');
        expect(cap.current.error).toBe('camera.error.storage_full');
      });
      cap.unmount();
    });
  });

  describe('HEIC handling', () => {
    it('converts HEIC files before compression', async () => {
      mockedGetExpense.mockResolvedValue(undefined);
      const mockJpegFile = new File(['jpeg'], 'test.jpg', { type: 'image/jpeg' });
      const mockCompressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
      mockedConvertHeicToJpeg.mockResolvedValue(mockJpegFile);
      mockedCompressImage.mockResolvedValue(mockCompressedBlob);
      (global.URL.createObjectURL as any).mockReturnValue('blob-url:cap.jpg');

      const cap = renderCamera(mockExpenseUuid);
      await waitFor(() => expect(cap.current.state).toBe('empty'));

      await selectFile(cap.container, 'cam', new File(['x'], 'p.heic', { type: 'image/heic' }));
      await waitFor(() => expect(cap.current.state).toBe('previewing'));

      expect(mockedConvertHeicToJpeg).toHaveBeenCalled();
      expect(mockedCompressImage).toHaveBeenCalledWith(mockJpegFile);
      cap.unmount();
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
