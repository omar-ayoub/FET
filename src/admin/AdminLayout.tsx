import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminSidebar } from './AdminSidebar';
import { useAdminAuth } from './contexts/AdminAuthContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { employee, logout } = useAdminAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="flex h-screen bg-surface-secondary">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-12 flex items-center justify-between px-4 bg-surface-primary border-b border-border-default flex-shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger for mobile */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-surface-secondary transition-ui"
              aria-label="Open menu"
            >
              <svg className="w-5 h-5 text-content-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-medium text-content-secondary">{t('admin.topbar.title')}</span>
          </div>

          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <span className="text-sm text-content-secondary">{employee?.name}</span>
            <button
              onClick={handleLogout}
              className="text-xs text-red-600 dark:text-red-400 hover:underline"
            >
              {t('admin.topbar.logout')}
            </button>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
