import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';

const tabs = [
  { path: '/', labelKey: 'nav.home', icon: 'home' },
  { path: '/expenses', labelKey: 'nav.expenses', icon: 'list' },
  { path: '/record', labelKey: 'nav.record', icon: 'mic' },
  { path: '/settings', labelKey: 'nav.settings', icon: 'settings' },
] as const;

function TabIcon({ icon }: { icon: string }) {
  const icons: Record<string, string> = {
    home: '🏠',
    list: '📋',
    mic: '🎙️',
    settings: '⚙️',
  };
  return <span className="text-xl mb-1">{icons[icon] || '•'}</span>;
}

export function BottomNav() {
  const { t } = useTranslation();

  return (
    <nav className="fixed bottom-0 inset-x-0 pb-safe-bottom z-40 bg-white border-t border-gray-200">
      <div className="flex items-center justify-around h-16">
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-3 py-2 ${
                isActive ? 'text-[#1e3a5f] font-semibold' : 'text-gray-500'
              }`
            }
          >
            <TabIcon icon={tab.icon} />
            <span className="text-xs">{t(tab.labelKey)}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
