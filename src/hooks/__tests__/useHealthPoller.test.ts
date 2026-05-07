import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useHealthPoller } from '../useHealthPoller';

describe('useHealthPoller', () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockFetch = vi.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllTimers();
  });

  it('polls health endpoint every 30 seconds while visible', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'healthy' }),
    });

    const { result } = renderHook(() => useHealthPoller());

    // Drain the immediate mount fetch
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    mockFetch.mockClear();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith('/health');
  });

  it('triggers immediate check on visibilitychange to visible', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'healthy' }),
    });

    const { result } = renderHook(() => useHealthPoller());

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      const event = new Event('visibilitychange');
      document.dispatchEvent(event);
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(mockFetch).toHaveBeenCalledWith('/health');
  });

  it('sets isOnline to true when response is 200 and status is not unhealthy', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'healthy' }),
    });

    const { result } = renderHook(() => useHealthPoller());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isOnline).toBe(true);
  });

  it('sets isOnline to false when response status is unhealthy', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'unhealthy' }),
    });

    const { result } = renderHook(() => useHealthPoller());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.isOnline).toBe(false);
  });

  it('emits reconnect callback when isOnline transitions false to true', async () => {
    const mockOnReconnect = vi.fn();
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'unhealthy' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'healthy' }),
      });

    const { result } = renderHook(() => useHealthPoller(mockOnReconnect));

    // Initial mount fetch resolves with unhealthy
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.isOnline).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });

    expect(result.current.isOnline).toBe(true);
    expect(mockOnReconnect).toHaveBeenCalled();
  });

  it('does not use navigator.onLine', async () => {
    const mockOnLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'healthy' }),
    });

    renderHook(() => useHealthPoller());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });

    expect(mockOnLine).not.toHaveBeenCalled();
  });

  it('clears interval and listener on unmount', async () => {
    const { unmount } = renderHook(() => useHealthPoller());

    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
    const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener');

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'visibilitychange',
      expect.any(Function)
    );
  });

  it('provides checkNow function for manual health check', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'healthy' }),
    });

    const { result } = renderHook(() => useHealthPoller());

    await act(async () => {
      await result.current.checkNow();
    });

    expect(mockFetch).toHaveBeenCalledWith('/health');
    expect(result.current.lastCheckedAt).toBeInstanceOf(Date);
  });
});
