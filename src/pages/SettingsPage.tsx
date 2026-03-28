import { useTranslation } from 'react-i18next';
import { useLogger } from '../hooks/useLogger';
import { clearLogs, type LogEntry } from '../services/logger';

function getLogColor(level: LogEntry['level']): string {
  switch (level) {
    case 'error': return 'text-red-700 bg-red-50';
    case 'warn': return 'text-yellow-700 bg-yellow-50';
    default: return 'text-gray-700 bg-gray-50';
  }
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function SettingsPage() {
  const { t } = useTranslation();
  const entries = useLogger();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">{t('nav.settings')}</h2>

      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-gray-800">{t('settings.event_log')}</h3>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={clearLogs}
              className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              style={{ minHeight: '36px' }}
            >
              {t('settings.clear_logs')}
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="text-sm text-gray-500 py-8 text-center">{t('settings.no_logs')}</p>
        ) : (
          <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
            {[...entries].reverse().map((entry, i) => (
              <div
                key={i}
                className={`px-3 py-2 rounded text-xs font-mono ${getLogColor(entry.level)}`}
              >
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-gray-400 flex-shrink-0">{formatTime(entry.timestamp)}</span>
                  <span className="font-semibold uppercase flex-shrink-0">{entry.source}</span>
                  <span className="break-all">{entry.message}</span>
                </div>
                {entry.data && (
                  <pre className="mt-1 text-[10px] text-gray-500 overflow-x-auto whitespace-pre-wrap break-all">
                    {JSON.stringify(entry.data, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
