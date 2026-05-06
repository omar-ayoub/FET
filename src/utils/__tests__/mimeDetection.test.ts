import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { detectBestMimeType, isMediaRecorderSupported } from '../mimeDetection';

describe('mimeDetection', () => {
  const originalMediaRecorder = global.MediaRecorder;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalMediaRecorder) {
      global.MediaRecorder = originalMediaRecorder;
    } else {
      delete (global as any).MediaRecorder;
    }
  });

  describe('detectBestMimeType', () => {
    it('returns audio/webm;codecs=opus when supported', () => {
      global.MediaRecorder = {
        isTypeSupported: vi.fn((type: string) => type === 'audio/webm;codecs=opus'),
      } as any;

      const result = detectBestMimeType();
      expect(result).toBe('audio/webm;codecs=opus');
    });

    it('returns audio/mp4 when webm is unsupported but mp4 is supported (Safari)', () => {
      global.MediaRecorder = {
        isTypeSupported: vi.fn((type: string) => type === 'audio/mp4'),
      } as any;

      const result = detectBestMimeType();
      expect(result).toBe('audio/mp4');
    });

    it('returns audio/ogg;codecs=opus as third fallback', () => {
      global.MediaRecorder = {
        isTypeSupported: vi.fn((type: string) => type === 'audio/ogg;codecs=opus'),
      } as any;

      const result = detectBestMimeType();
      expect(result).toBe('audio/ogg;codecs=opus');
    });

    it('returns empty string when no specific type is supported', () => {
      global.MediaRecorder = {
        isTypeSupported: vi.fn(() => false),
      } as any;

      const result = detectBestMimeType();
      expect(result).toBe('');
    });

    it('returns empty string when MediaRecorder.isTypeSupported returns true for browser default only', () => {
      global.MediaRecorder = {
        isTypeSupported: vi.fn(() => false),
      } as any;

      const result = detectBestMimeType();
      expect(result).toBe('');
    });
  });

  describe('isMediaRecorderSupported', () => {
    it('returns true when MediaRecorder is defined', () => {
      global.MediaRecorder = {} as any;
      expect(isMediaRecorderSupported()).toBe(true);
    });

    it('returns false when MediaRecorder is undefined', () => {
      delete (global as any).MediaRecorder;
      expect(isMediaRecorderSupported()).toBe(false);
    });
  });
});
