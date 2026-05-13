import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLogger } from '../hooks/useLogger';
import { clearLogs, type LogEntry } from '../services/logger';

function getLogClass(level: LogEntry['level']): string {
  switch (level) {
    case 'error':
      return 'text-error bg-error/10 border border-error/30';
    case 'warn':
      return 'text-secondary bg-secondary/10 border border-secondary/30';
    default:
      return 'text-on-surface bg-surface-container-low border border-outline-variant';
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
  { value: 'dark' as const, labelKey: 'settings.theme_dark', Icon: MoonIcon },
  { value: 'system' as const, labelKey: 'settings.theme_system', Icon: SystemIcon },
];

const SHOW_LABELS_KEY = 'pillars-show-status-labels';

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-label-md uppercase tracking-wider text-on-surface-variant mb-sm ps-1">
      {children}
    </p>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { employee, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const entries = useLogger();
  const [showLogs, setShowLogs] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showStatusLabels, setShowStatusLabels] = useState(
    () => localStorage.getItem(SHOW_LABELS_KEY) !== 'false',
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
    <div className="max-w-lg mx-auto px-md py-lg space-y-xl">
      {/* Appearance */}
      <section>
        <SectionLabel>{t('settings.appearance')}</SectionLabel>
        <div className="flex bg-surface-container-low border border-outline-variant rounded p-1.5 gap-1.5">
          {THEME_OPTIONS.map(({ value, labelKey, Icon }) => {
            const isActive = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                className={`flex-1 min-h-12 flex flex-col items-center justify-center gap-1.5 rounded text-label-md transition-colors ${
                  isActive
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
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
          <SectionLabel>{t('settings.account')}</SectionLabel>
          <div className="bg-surface-container border border-outline-variant rounded">
            <div className="flex items-center justify-between gap-md p-lg">
              <span className="text-label-lg text-on-surface truncate">{employee.name}</span>
              {!showLogoutConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="flex-shrink-0 min-h-10 px-md text-label-md font-semibold text-error border border-error rounded hover:bg-error/10 transition-colors"
                >
                  {t('settings.logout')}
                </button>
              ) : (
                <div className="flex items-center gap-sm flex-shrink-0">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-10 px-md text-label-md font-semibold rounded bg-error-container text-on-error-container hover:opacity-90 transition-opacity"
                  >
                    {t('settings.logout_yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogoutConfirm(false)}
                    className="min-h-10 px-md text-label-md font-semibold rounded border border-outline-variant text-on-surface hover:bg-surface-container-high transition-colors"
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
        <SectionLabel>{t('settings.expenses_display')}</SectionLabel>
        <div className="bg-surface-container border border-outline-variant rounded">
          <button
            type="button"
            role="switch"
            aria-checked={showStatusLabels}
            onClick={toggleStatusLabels}
            className="w-full flex items-center justify-between gap-md p-lg text-start"
          >
            <div className="min-w-0">
              <div className="text-label-lg text-on-surface">
                {t('settings.show_status_labels')}
              </div>
              <div className="text-body-md text-on-surface-variant mt-sm">
                {t('settings.show_status_labels_hint')}
              </div>
            </div>
            <div
              className={`flex-shrink-0 w-11 h-6 rounded-xl transition-colors ${
                showStatusLabels ? 'bg-ember' : 'bg-outline-variant'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-on-surface shadow-sm mt-0.5 transition-transform ${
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
            className="w-full flex items-center justify-between py-2 ps-1 pe-1"
          >
            <p className="text-label-md uppercase tracking-wider text-on-surface-variant">
              {t('settings.event_log')}
            </p>
            <svg
              className={`w-4 h-4 text-on-surface-variant transition-transform ${
                showLogs ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>

          {showLogs && (
            <div className="mt-sm">
              <p className="text-body-md text-on-surface-variant mb-md ps-1">
                {t('settings.event_log_description')}
              </p>
              {entries.length > 0 && (
                <button
                  type="button"
                  onClick={clearLogs}
                  className="min-h-10 px-md text-label-md text-on-surface-variant hover:text-on-surface bg-surface-container-low border border-outline-variant rounded transition-colors mb-sm"
                >
                  {t('settings.clear_logs')}
                </button>
              )}

              {entries.length === 0 ? (
                <p className="text-body-md text-on-surface-variant py-lg text-center">
                  {t('settings.no_logs')}
                </p>
              ) : (
                <div className="space-y-sm max-h-[60vh] overflow-y-auto">
                  {[...entries].reverse().map((entry, i) => (
                    <div key={i} className={`px-sm py-sm rounded text-code font-mono ${getLogClass(entry.level)}`}>
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-on-surface-variant flex-shrink-0">{formatTime(entry.timestamp)}</span>
                        <span className="font-semibold uppercase flex-shrink-0">{entry.source}</span>
                        <span className="break-all">{entry.message}</span>
                      </div>
                      {entry.data && (
                        <pre className="mt-1 text-[10px] text-on-surface-variant overflow-x-auto whitespace-pre-wrap break-all">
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
