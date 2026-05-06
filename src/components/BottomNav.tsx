import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';

const tabs = [
  { path: '/', labelKey: 'nav.home', icon: 'home' },
  { path: '/expenses', labelKey: 'nav.expenses', icon: 'list' },
  { path: '/record', labelKey: 'nav.record', icon: 'mic' },
  { path: '/settings', labelKey: 'nav.settings', icon: 'settings' },
] as const;

function TabIcon({ icon, isActive }: { icon: string; isActive: boolean }) {
  const cls = `w-6 h-6 ${isActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-400 dark:text-gray-500'}`;
  const strokeWidth = isActive ? 2 : 1.5;

  if (icon === 'home') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" strokeWidth={strokeWidth} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621-.504-1.125-1.125-1.125h-3.375c-.621 0-1.125.504-1.125 1.125V21H4.5c-.621 0-1.125-.504-1.125-1.125V9.75Z" />
      </svg>
    );
  }

  if (icon === 'list') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" strokeWidth={strokeWidth} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .231.035.454.1.664m0 0a48.536 48.536 0 0 1 1.123-.08m0 0H18" />
      </svg>
    );
  }

  if (icon === 'mic') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" strokeWidth={strokeWidth} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
      </svg>
    );
  }

  if (icon === 'settings') {
    return (
      <svg className={cls} fill="none" viewBox="0 0 24 24" strokeWidth={strokeWidth} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 0 1 0 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.212 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      </svg>
    );
  }

  return <div className="w-6 h-6" />;
}

export function BottomNav() {
  const { t } = useTranslation();

  return (
    <nav className="fixed bottom-0 inset-x-0 pb-safe-bottom z-40 bg-surface-primary border-t border-border-default">
      <div className="flex items-center justify-around h-16">
        {tabs.map((tab) => {
          const isRecord = tab.icon === 'mic';
          return (
            <NavLink
              key={tab.path}
              to={tab.path}
              end
              className={({ isActive }) =>
                isRecord
                  ? 'flex flex-col items-center justify-center min-w-14 min-h-14 -translate-y-3'
                  : `flex flex-col items-center justify-center min-w-12 min-h-12 ps-3 pe-3 py-2 ${
                      isActive ? 'text-primary-600 dark:text-primary-400 font-semibold' : 'text-gray-500 dark:text-gray-400'
                    }`
              }
            >
              {({ isActive }) => (
                <>
                  {isRecord ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <div className={`w-12 h-12 flex items-center justify-center rounded-full shadow-md ${
                        isActive ? 'bg-red-500 dark:bg-red-500' : 'bg-red-600 dark:bg-red-700'
                      }`}>
                        <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                        </svg>
                      </div>
                      <span className={`text-xs mt-0.5 ${isActive ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-gray-500 dark:text-gray-400'}`}>
                        {t(tab.labelKey)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <TabIcon icon={tab.icon} isActive={isActive} />
                      <span className="text-xs mt-0.5">{t(tab.labelKey)}</span>
                    </>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
