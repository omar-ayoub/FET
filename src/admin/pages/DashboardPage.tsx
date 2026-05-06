import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { AdminCard } from '../components/AdminCard';
import { adminApi } from '../services/adminApiClient';

interface Stats {
  total_employees: number;
  active_employees: number;
  total_expenses: number;
  total_glossary_entries: number;
  total_corrections: number;
  total_ai_calls: number;
  total_ai_cost_usd: number;
}

interface Totals {
  total_calls: number;
  total_cost_usd: number;
  total_tokens: number;
}

export function DashboardPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<Stats | null>(null);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    adminApi<Stats>('/admin/system/stats').then(setStats).catch(() => {});
    adminApi<Totals>('/admin/usage/totals').then(setTotals).catch(() => {});
    adminApi('/admin/system/health').then(setHealth).catch(() => {});
  }, []);

  const healthLabel = health?.status === 'healthy'
    ? '✓ Healthy'
    : health?.status === 'degraded'
    ? '! Degraded'
    : health?.status
    ? '✗ Unhealthy'
    : '...';

  return (
    <div>
      <AdminPageHeader title={t('admin.dashboard.title')} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <AdminCard
          label={t('admin.dashboard.active_users')}
          value={stats?.active_employees ?? '...'}
          sublabel={`${stats?.total_employees ?? 0} total`}
        />
        <AdminCard
          label={t('admin.dashboard.total_expenses')}
          value={stats?.total_expenses ?? '...'}
        />
        <AdminCard
          label={t('admin.dashboard.ai_cost_today')}
          value={totals ? `$${totals.total_cost_usd.toFixed(4)}` : '...'}
          sublabel={totals ? `${totals.total_calls} calls` : undefined}
        />
        <AdminCard
          label={t('admin.dashboard.system_health')}
          value={healthLabel}
        />
      </div>

      {/* Quick stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminCard
          label={t('admin.system.total_glossary')}
          value={stats?.total_glossary_entries ?? '...'}
        />
        <AdminCard
          label={t('admin.system.total_corrections')}
          value={stats?.total_corrections ?? '...'}
        />
        <AdminCard
          label={t('admin.system.total_ai_calls')}
          value={stats?.total_ai_calls ?? '...'}
        />
      </div>
    </div>
  );
}
