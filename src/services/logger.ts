export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  source: string;
  message: string;
  data?: Record<string, unknown>;
}

const MAX_ENTRIES = 200;
const entries: LogEntry[] = [];
const listeners: Set<() => void> = new Set();

function emit(level: LogLevel, source: string, message: string, data?: Record<string, unknown>) {
  const entry: LogEntry = { timestamp: new Date(), level, source, message, data };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.splice(0, entries.length - MAX_ENTRIES);
  }

  // Also log to console with structured format
  const consoleFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info;
  consoleFn(`[${source}] ${message}`, data ?? '');

  listeners.forEach((fn) => fn());
}

export const logger = {
  info: (source: string, message: string, data?: Record<string, unknown>) => emit('info', source, message, data),
  warn: (source: string, message: string, data?: Record<string, unknown>) => emit('warn', source, message, data),
  error: (source: string, message: string, data?: Record<string, unknown>) => emit('error', source, message, data),
};

export function getLogEntries(): LogEntry[] {
  return [...entries];
}

export function clearLogs(): void {
  entries.length = 0;
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
