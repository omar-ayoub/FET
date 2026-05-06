import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLogger } from '../hooks/useLogger';
import { clearLogs, type LogEntry } from '../services/logger';

function getLogColor(level: LogEntry['level']): string {
  switch (level) {
    case 'error': return 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
    case 'warn': return 'text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
    default: return 'text-content-primary bg-surface-secondary';
  }
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0H3" />
    </svg>
  );
}

const THEME_OPTIONS = [
  { value: 'light' as const, labelKey: 'settings.theme_light', Icon: SunIcon },
  { value: 'dark'  as const, labelKey: 'settings.theme_dark',  Icon: MoonIcon },
  { value: 'system' as const, labelKey: 'settings.theme_system', Icon: SystemIcon },
];

const SHOW_LABELS_KEY = 'pillars-show-status-labels';

export function SettingsPage() {
  const { t } = useTranslation();
  const { employee, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const entries = useLogger();
  const [showLogs, setShowLogs] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showStatusLabels, setShowStatusLabels] = useState(
    () => localStorage.getItem(SHOW_LABELS_KEY) !== 'false'
  );

  const toggleStatusLabels = () => {
    const next = !showStatusLabels;
    localStorage.setItem(SHOW_LABELS_KEY, next ? 'true' : 'false');
    setShowStatusLabels(next);
  };

  const handleLogout = () => {
    logout();
    setShowLogoutConfirm(false);
  };

  return (
    <div className="max-w-lg mx-auto ps-4 pe-4 py-6 space-y-6">

      {/* Appearance */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2 ps-1">
          {t('settings.appearance')}
        </p>
        <div className="flex bg-surface-secondary rounded-xl p-1 gap-1">
          {THEME_OPTIONS.map(({ value, labelKey, Icon }) => {
            const isActive = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                className={`flex-1 min-h-12 flex flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-ui focus-ring ${
                  isActive
                    ? 'bg-surface-elevated text-content-primary shadow-sm'
                    : 'text-content-secondary hover:text-content-primary'
                }`}
              >
                <Icon />
                {t(labelKey)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Account */}
      {employee && (
        <section>
          <p className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2 ps-1">
            {t('settings.account')}
          </p>
          <div className="bg-surface-elevated rounded-xl border border-border-default">
            <div className="flex items-center justify-between py-3 ps-4 pe-4">
              <span className="text-sm font-medium text-content-primary truncate">{employee.name}</span>
              {!showLogoutConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="ms-4 flex-shrink-0 min-h-9 ps-4 pe-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-ui focus-ring"
                >
                  {t('settings.logout')}
                </button>
              ) : (
                <div className="ms-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-9 ps-3 pe-3 py-1.5 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-ui focus-ring"
                  >
                    {t('settings.logout_yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogoutConfirm(false)}
                    className="min-h-9 ps-3 pe-3 py-1.5 text-sm font-medium text-content-primary bg-surface-secondary rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-ui focus-ring-secondary"
                  >
                    {t('settings.logout_no')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Expenses Display */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2 ps-1">
          {t('settings.expenses_display')}
        </p>
        <div className="bg-surface-elevated rounded-xl border border-border-default divide-y divide-border-default">
          <button
            type="button"
            role="switch"
            aria-checked={showStatusLabels}
            onClick={toggleStatusLabels}
            className="w-full flex items-center justify-between py-3 ps-4 pe-4 focus-ring rounded-xl"
          >
            <div className="text-start">
              <div className="text-sm font-medium text-content-primary">
                {t('settings.show_status_labels')}
              </div>
              <div className="text-xs text-content-secondary mt-0.5">
                {t('settings.show_status_labels_hint')}
              </div>
            </div>
            <div
              className={`ms-4 flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 ${
                showStatusLabels ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-sm mt-0.5 transition-transform duration-200 ${
                  showStatusLabels ? 'translate-x-5 ms-0.5' : 'translate-x-0.5'
                }`}
              />
            </div>
          </button>
        </div>
      </section>

      {/* Event Log — admin/support only */}
      {localStorage.getItem('pillars-debug-mode') && (
      <section>
        <button
          type="button"
          onClick={() => setShowLogs(!showLogs)}
          className="w-full flex items-center justify-between py-2 ps-1 pe-1 focus-ring-secondary rounded"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
            {t('settings.event_log')}
          </p>
          <svg
            className={`w-4 h-4 text-content-secondary transition-ui ${showLogs ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
          </svg>
        </button>

        {showLogs && (
          <div className="mt-2">
            <p className="text-xs text-content-secondary mb-3 ps-1">
              {t('settings.event_log_description')}
            </p>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={clearLogs}
                className="min-h-9 ps-3 pe-3 py-1.5 text-xs text-content-secondary hover:text-content-primary bg-surface-secondary hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-ui mb-2"
              >
                {t('settings.clear_logs')}
              </button>
            )}

            {entries.length === 0 ? (
              <p className="text-sm text-content-secondary py-6 text-center">{t('settings.no_logs')}</p>
            ) : (
              <div className="space-y-1 max-h-center overflow-y-auto">
                {[...entries].reverse().map((entry, i) => (
                  <div
                    key={i}
                    className={`ps-3 pe-3 py-2 rounded-lg text-xs font-mono ${getLogColor(entry.level)}`}
                  >
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-content-secondary flex-shrink-0">{formatTime(entry.timestamp)}</span>
                      <span className="font-semibold uppercase flex-shrink-0">{entry.source}</span>
                      <span className="break-all">{entry.message}</span>
                    </div>
                    {entry.data && (
                      <pre className="mt-1 text-[10px] text-content-secondary overflow-x-auto whitespace-pre-wrap break-all">
                        {JSON.stringify(entry.data, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
      )}

    </div>
  );
}
