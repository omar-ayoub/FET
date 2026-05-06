import { useState, useEffect, useCallback, useRef } from 'react';
import { logger } from '../services/logger';

interface UseHealthPollerReturn {
  isOnline: boolean;
  lastCheckedAt: Date | null;
  checkNow: () => Promise<void>;
}

export function useHealthPoller(onReconnect?: () => void): UseHealthPollerReturn {
  const [isOnline, setIsOnline] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const wasOnlineRef = useRef(false);

  const checkHealth = useCallback(async () => {
    try {
      const response = await fetch('/health');
      const data = await response.json();
      
      const nowOnline = response.ok && data.status !== 'unhealthy';
      setLastCheckedAt(new Date());
      
      if (!wasOnlineRef.current && nowOnline) {
        logger.info('health', 'Backend reconnected');
        if (onReconnect) onReconnect();
      }

      wasOnlineRef.current = nowOnline;
      setIsOnline(nowOnline);
    } catch {
      if (wasOnlineRef.current) {
        logger.warn('health', 'Backend unreachable');
      }
      setIsOnline(false);
      setLastCheckedAt(new Date());
      wasOnlineRef.current = false;
    }
  }, [onReconnect]);

  useEffect(() => {
    // Check immediately on mount
    checkHealth();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkHealth();
      }
    }, 30000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkHealth();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkHealth]);

  return { isOnline, lastCheckedAt, checkNow: checkHealth };
}
