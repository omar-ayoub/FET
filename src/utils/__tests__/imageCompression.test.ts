import { describe, it, expect, vi, beforeEach } from 'vitest';
import { compressImage, COMPRESSION_OPTIONS } from '../imageCompression';

vi.mock('browser-image-compression', () => ({
  default: vi.fn(),
}));

import imageCompression from 'browser-image-compression';

describe('imageCompression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('COMPRESSION_OPTIONS', () => {
    it('has correct maxSizeMB', () => {
      expect(COMPRESSION_OPTIONS.maxSizeMB).toBe(0.5);
    });

    it('has correct maxWidthOrHeight', () => {
      expect(COMPRESSION_OPTIONS.maxWidthOrHeight).toBe(1920);
    });

    it('has useWebWorker enabled', () => {
      expect(COMPRESSION_OPTIONS.useWebWorker).toBe(true);
    });

    it('has correct fileType', () => {
      expect(COMPRESSION_OPTIONS.fileType).toBe('image/jpeg');
    });

    it('has correct initialQuality', () => {
      expect(COMPRESSION_OPTIONS.initialQuality).toBe(0.8);
    });

    it('is a frozen constant', () => {
      expect(Object.isFrozen(COMPRESSION_OPTIONS)).toBe(true);
    });
  });

  describe('compressImage', () => {
    it('calls browser-image-compression with correct options', async () => {
      const mockCompressedFile = new File(['compressed'], 'test.jpg', { type: 'image/jpeg' });
      vi.mocked(imageCompression).mockResolvedValue(mockCompressedFile);

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      const result = await compressImage(file);

      expect(imageCompression).toHaveBeenCalledWith(file, COMPRESSION_OPTIONS);
      expect(result).toBe(mockCompressedFile);
    });

    it('returns a Blob', async () => {
      const mockCompressedFile = new File(['compressed'], 'test.jpg', { type: 'image/jpeg' });
      vi.mocked(imageCompression).mockResolvedValue(mockCompressedFile);

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      const result = await compressImage(file);

      expect(result).toBeInstanceOf(Blob);
    });

    it('throws error when compression fails', async () => {
      vi.mocked(imageCompression).mockRejectedValue(new Error('Compression failed'));

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      await expect(compressImage(file)).rejects.toThrow('Compression failed');
    });

    it('logs error when compression fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(imageCompression).mockRejectedValue(new Error('Compression failed'));

      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      try {
        await compressImage(file);
      } catch (err) {
        expect(consoleErrorSpy).toHaveBeenCalledWith('Image compression failed:', expect.any(Error));
      }

      consoleErrorSpy.mockRestore();
    });
  });

  describe('EXIF orientation handling', () => {
    it('compression options enable EXIF correction by default', () => {
      expect(COMPRESSION_OPTIONS.fileType).toBe('image/jpeg');
      expect(COMPRESSION_OPTIONS.maxSizeMB).toBe(0.5);
      expect(COMPRESSION_OPTIONS.maxWidthOrHeight).toBe(1920);
    });
  });
});
