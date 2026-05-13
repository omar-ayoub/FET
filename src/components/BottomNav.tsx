import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';

const TABS = [
  { path: '/', labelKey: 'nav.home', icon: 'home', end: true },
  { path: '/expenses', labelKey: 'nav.expenses', icon: 'list', end: true },
  { path: '/record', labelKey: 'nav.record', icon: 'mic', end: true },
  { path: '/settings', labelKey: 'nav.settings', icon: 'settings', end: true },
] as const;

export function BottomNav() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('nav.main', 'Main navigation')}
      className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline-variant pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-around h-20 px-md">
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.end}
            className={({ isActive }) =>
              [
                'flex flex-col items-center justify-center gap-1 min-w-12 min-h-12 px-3 py-1 rounded-full transition-colors',
                isActive
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:text-on-surface',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <TabIcon name={tab.icon} active={isActive} />
                <span className="text-label-md">{t(tab.labelKey)}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function TabIcon({ name, active }: { name: string; active: boolean }) {
  const fill = active ? 'currentColor' : 'none';
  const stroke = 'currentColor';
  const sw = active ? 2 : 1.75;
  switch (name) {
    case 'home':
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={sw} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-8.5Z" />
        </svg>
      );
    case 'list':
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={sw} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
        </svg>
      );
    case 'mic':
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={sw} aria-hidden="true">
          <rect x="9" y="3" width="6" height="12" rx="3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
        </svg>
      );
    case 'settings':
      return (
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={sw} aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
      );
    default:
      return <span className="w-6 h-6" />;
  }
}
