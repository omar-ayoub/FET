import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVoiceRecorder } from '../useVoiceRecorder';

vi.mock('../../db/expenses', () => ({
  updateExpense: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../utils/mimeDetection', () => ({
  detectBestMimeType: vi.fn(() => 'audio/webm;codecs=opus'),
}));

function createMockMediaRecorder() {
  let ondataavailable: ((e: { data: Blob }) => void) | null = null;
  let onstop: (() => void) | null = null;
  let onerror: (() => void) | null = null;
  let recorderState = 'inactive';

  const instance = {
    start: vi.fn(() => { recorderState = 'recording'; }),
    stop: vi.fn(() => {
      recorderState = 'inactive';
      // Simulate data chunk
      if (ondataavailable) {
        ondataavailable({ data: new Blob(['audio-data'], { type: 'audio/webm' }) });
      }
      if (onstop) onstop();
    }),
    get state() { return recorderState; },
    set ondataavailable(fn: any) { ondataavailable = fn; },
    get ondataavailable() { return ondataavailable; },
    set onstop(fn: any) { onstop = fn; },
    get onstop() { return onstop; },
    set onerror(fn: any) { onerror = fn; },
    get onerror() { return onerror; },
    fireError: () => { if (onerror) onerror(); },
  };

  return instance;
}

describe('useVoiceRecorder', () => {
  const mockGetUserMedia = vi.fn();
  let MockMediaRecorder: ReturnType<typeof vi.fn>;
  let latestRecorderInstance: ReturnType<typeof createMockMediaRecorder>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    latestRecorderInstance = createMockMediaRecorder();
    MockMediaRecorder = vi.fn(() => latestRecorderInstance);

    Object.defineProperty(navigator, 'mediaDevices', {
      writable: true,
      value: {
        getUserMedia: mockGetUserMedia,
      },
    });

    Object.defineProperty(navigator, 'permissions', {
      writable: true,
      value: {
        query: vi.fn(() => Promise.resolve({ state: 'prompt' })),
      },
    });

    global.MediaRecorder = MockMediaRecorder as any;
    global.MediaRecorder.prototype.start = vi.fn();
    global.MediaRecorder.prototype.stop = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { writable: true, value: vi.fn() });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function setupGrantedStream() {
    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) };
    mockGetUserMedia.mockResolvedValue(mockStream);
    return mockStream;
  }

  // ── FR-001: Initial state ──

  describe('initial state', () => {
    it('starts idle with prompt permission', () => {
      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      expect(result.current.state).toBe('idle');
      expect(result.current.permission).toBe('prompt');
      expect(result.current.duration).toBe(0);
      expect(result.current.error).toBe(null);
      expect(result.current.audioBlob).toBe(null);
      expect(result.current.audioMimeType).toBe(null);
      expect(result.current.isPlaying).toBe(false);
      expect(result.current.playbackProgress).toBe(0);
    });
  });

  // ── FR-007: Microphone permission handling ──

  describe('permission handling', () => {
    it('sets permission to granted on successful getUserMedia', async () => {
      setupGrantedStream();

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.permission).toBe('granted');
      expect(result.current.error).toBe(null);
    });

    it('sets permission denied error on NotAllowedError', async () => {
      const err = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
      mockGetUserMedia.mockRejectedValue(err);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.permission).toBe('denied');
      expect(result.current.error).toBe('recorder.error.permission_denied');
    });

    it('sets no_microphone error on NotFoundError', async () => {
      const err = Object.assign(new Error('Not found'), { name: 'NotFoundError' });
      mockGetUserMedia.mockRejectedValue(err);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.error).toBe('recorder.error.no_microphone');
    });

    it('sets mic_in_use error on NotReadableError', async () => {
      const err = Object.assign(new Error('Not readable'), { name: 'NotReadableError' });
      mockGetUserMedia.mockRejectedValue(err);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.error).toBe('recorder.error.mic_in_use');
    });

    it('sets unsupported error on unknown errors', async () => {
      mockGetUserMedia.mockRejectedValue(new Error('Unknown'));

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(result.current.error).toBe('recorder.error.unsupported');
    });
  });

  // ── FR-001: Hold-to-record / state transitions ──

  describe('recording lifecycle', () => {
    it('startRecording transitions to recording state', async () => {
      setupGrantedStream();

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.startRecording();
      });

      expect(result.current.state).toBe('recording');
      expect(latestRecorderInstance.start).toHaveBeenCalled();
    });

    it('stopRecording after ≥1s saves blob and transitions to review', async () => {
      setupGrantedStream();

      // Use a recorder that delays onstop so we can advance time
      let capturedOnStop: (() => void) | null = null;
      let capturedOnData: ((e: { data: Blob }) => void) | null = null;
      const delayedInstance = {
        start: vi.fn(),
        stop: vi.fn(() => {
          if (capturedOnData) {
            capturedOnData({ data: new Blob(['audio'], { type: 'audio/webm' }) });
          }
          if (capturedOnStop) capturedOnStop();
        }),
        state: 'recording',
        set ondataavailable(fn: any) { capturedOnData = fn; },
        set onstop(fn: any) { capturedOnStop = fn; },
        set onerror(_fn: any) { /* noop */ },
      };
      MockMediaRecorder.mockImplementation(() => delayedInstance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => {
        await result.current.startRecording();
      });

      // Advance past 1 second threshold
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1500);
      });

      await act(async () => {
        result.current.stopRecording();
      });

      expect(result.current.state).toBe('review');
      expect(result.current.audioBlob).toBeInstanceOf(Blob);
      expect(result.current.audioMimeType).toBe('audio/webm;codecs=opus');
    });

    it('stopRecording saves audio to database via updateExpense', async () => {
      const { updateExpense } = await import('../../db/expenses');
      setupGrantedStream();

      let capturedOnStop: (() => void) | null = null;
      let capturedOnData: ((e: { data: Blob }) => void) | null = null;
      const instance = {
        start: vi.fn(),
        stop: vi.fn(() => {
          if (capturedOnData) capturedOnData({ data: new Blob(['audio'], { type: 'audio/webm' }) });
          if (capturedOnStop) capturedOnStop();
        }),
        state: 'recording',
        set ondataavailable(fn: any) { capturedOnData = fn; },
        set onstop(fn: any) { capturedOnStop = fn; },
        set onerror(_fn: any) { /* noop */ },
      };
      MockMediaRecorder.mockImplementation(() => instance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'expense-123' })
      );

      await act(async () => { await result.current.startRecording(); });
      await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
      await act(async () => { result.current.stopRecording(); });

      // Let the async updateExpense call resolve
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });

      expect(updateExpense).toHaveBeenCalledWith('expense-123', {
        audio_blob: expect.any(Blob),
        audio_mime_type: 'audio/webm;codecs=opus',
      });
    });
  });

  // ── FR-008: Interruption — recording <1s is discarded ──

  describe('interruption recovery (FR-008)', () => {
    it('discards recording shorter than 1 second', async () => {
      setupGrantedStream();

      let capturedOnStop: (() => void) | null = null;
      let capturedOnData: ((e: { data: Blob }) => void) | null = null;
      const instance = {
        start: vi.fn(),
        stop: vi.fn(() => {
          if (capturedOnData) capturedOnData({ data: new Blob(['x'], { type: 'audio/webm' }) });
          if (capturedOnStop) capturedOnStop();
        }),
        state: 'recording',
        set ondataavailable(fn: any) { capturedOnData = fn; },
        set onstop(fn: any) { capturedOnStop = fn; },
        set onerror(_fn: any) { /* noop */ },
      };
      MockMediaRecorder.mockImplementation(() => instance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });

      // Only 500ms elapsed — less than 1s threshold
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });

      await act(async () => { result.current.stopRecording(); });

      expect(result.current.state).toBe('idle');
      expect(result.current.audioBlob).toBe(null);
      expect(result.current.error).toBe('recorder.interrupted');
    });

    it('handles MediaRecorder error event gracefully', async () => {
      setupGrantedStream();

      let capturedOnError: (() => void) | null = null;
      const instance = {
        start: vi.fn(),
        stop: vi.fn(),
        state: 'recording',
        set ondataavailable(_fn: any) { /* noop */ },
        set onstop(_fn: any) { /* noop */ },
        set onerror(fn: any) { capturedOnError = fn; },
      };
      MockMediaRecorder.mockImplementation(() => instance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });

      // Simulate a MediaRecorder error
      await act(async () => {
        if (capturedOnError) capturedOnError();
      });

      expect(result.current.state).toBe('idle');
      expect(result.current.error).toBe('recorder.error.unsupported');
    });
  });

  // ── FR-012: Haptic feedback ──

  describe('haptic feedback (FR-012)', () => {
    it('triggers vibration on recording start', async () => {
      setupGrantedStream();
      MockMediaRecorder.mockImplementation(() => createMockMediaRecorder());

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });

      expect(navigator.vibrate).toHaveBeenCalledWith(50);
    });

    it('triggers vibration pattern on recording stop', async () => {
      setupGrantedStream();

      let capturedOnStop: (() => void) | null = null;
      const instance = {
        start: vi.fn(),
        stop: vi.fn(() => { if (capturedOnStop) capturedOnStop(); }),
        state: 'recording',
        set ondataavailable(_fn: any) { /* noop */ },
        set onstop(fn: any) { capturedOnStop = fn; },
        set onerror(_fn: any) { /* noop */ },
      };
      MockMediaRecorder.mockImplementation(() => instance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });
      await act(async () => { result.current.stopRecording(); });

      expect(navigator.vibrate).toHaveBeenCalledWith([50, 50, 50]);
    });
  });

  // ── FR-006: Re-record ──

  describe('re-record (FR-006)', () => {
    it('resets all state and clears audio from database', async () => {
      const { updateExpense } = await import('../../db/expenses');

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { result.current.reRecord(); });

      expect(result.current.state).toBe('idle');
      expect(result.current.audioBlob).toBe(null);
      expect(result.current.audioMimeType).toBe(null);
      expect(result.current.duration).toBe(0);
      expect(result.current.isPlaying).toBe(false);
      expect(result.current.playbackProgress).toBe(0);
      expect(result.current.error).toBe(null);

      expect(updateExpense).toHaveBeenCalledWith('test-uuid', {
        audio_blob: null,
        audio_mime_type: null,
      });
    });
  });

  // ── FR-009: 300ms hold delay ──

  describe('pointer hold delay (FR-009)', () => {
    it('onPointerDown does not start recording immediately', async () => {
      setupGrantedStream();
      MockMediaRecorder.mockImplementation(() => createMockMediaRecorder());

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      const mockEvent = {
        pointerId: 1,
        currentTarget: { setPointerCapture: vi.fn() },
      } as unknown as React.PointerEvent;

      act(() => { result.current.onPointerDown(mockEvent); });

      // Before 300ms, state should still be idle
      expect(result.current.state).toBe('idle');
    });

    it('onPointerUp before 300ms cancels recording start', async () => {
      setupGrantedStream();

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      const mockEvent = {
        pointerId: 1,
        currentTarget: { setPointerCapture: vi.fn() },
      } as unknown as React.PointerEvent;

      act(() => { result.current.onPointerDown(mockEvent); });

      // Release before 300ms
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
        result.current.onPointerUp();
      });

      expect(result.current.state).toBe('idle');
    });

    it('onPointerCancel before 300ms cancels recording start', async () => {
      setupGrantedStream();

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      const mockEvent = {
        pointerId: 1,
        currentTarget: { setPointerCapture: vi.fn() },
      } as unknown as React.PointerEvent;

      act(() => { result.current.onPointerDown(mockEvent); });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(200);
        result.current.onPointerCancel();
      });

      expect(result.current.state).toBe('idle');
    });
  });

  // ── FR-010: Auto-stop at 5 minutes ──

  describe('max duration auto-stop (FR-010)', () => {
    it('auto-stops recording at 300 seconds', async () => {
      setupGrantedStream();

      let capturedOnStop: (() => void) | null = null;
      let capturedOnData: ((e: { data: Blob }) => void) | null = null;
      const instance = {
        start: vi.fn(),
        stop: vi.fn(() => {
          if (capturedOnData) capturedOnData({ data: new Blob(['audio'], { type: 'audio/webm' }) });
          if (capturedOnStop) capturedOnStop();
        }),
        state: 'recording' as string,
        set ondataavailable(fn: any) { capturedOnData = fn; },
        set onstop(fn: any) { capturedOnStop = fn; },
        set onerror(_fn: any) { /* noop */ },
      };
      MockMediaRecorder.mockImplementation(() => instance);

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });

      // Advance to 300 seconds (5 minutes) using async to handle promises
      for (let i = 0; i < 300; i++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }

      expect(result.current.error).toBe('recorder.max_duration_reached');
    });
  });

  // ── FR-003: Duration timer ──

  describe('duration timer (FR-003)', () => {
    it('increments duration every second while recording', async () => {
      setupGrantedStream();
      MockMediaRecorder.mockImplementation(() => {
        return {
          start: vi.fn(),
          stop: vi.fn(),
          state: 'recording',
          set ondataavailable(_fn: any) { /* noop */ },
          set onstop(_fn: any) { /* noop */ },
          set onerror(_fn: any) { /* noop */ },
        };
      });

      const { result } = renderHook(() =>
        useVoiceRecorder({ expenseDeviceUuid: 'test-uuid' })
      );

      await act(async () => { await result.current.startRecording(); });

      expect(result.current.duration).toBe(0);

      await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(result.current.duration).toBe(1);

      await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(result.current.duration).toBe(2);

      await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(result.current.duration).toBe(3);
    });
  });
});
