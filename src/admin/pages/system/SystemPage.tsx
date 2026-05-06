import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminCard } from '../../components/AdminCard';
import { AdminBadge } from '../../components/AdminBadge';
import { adminApi } from '../../services/adminApiClient';

interface HealthStatus {
  status: string;
  version: string;
  environment: string;
  checks: Record<string, { status: string; details?: Record<string, unknown> }>;
}

interface SystemStats {
  total_employees: number;
  active_employees: number;
  total_expenses: number;
  total_glossary_entries: number;
  total_corrections: number;
  total_ai_calls: number;
  total_ai_cost_usd: number;
}

export function SystemPage() {
  const { t } = useTranslation();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);

  const fetchHealth = () => {
    setHealthLoading(true);
    adminApi<HealthStatus>('/admin/system/health')
      .then(setHealth)
      .catch(() => {})
      .finally(() => setHealthLoading(false));
  };

  const fetchStats = () => {
    setStatsLoading(true);
    adminApi<SystemStats>('/admin/system/stats')
      .then(setStats)
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  };

  useEffect(() => {
    fetchHealth();
    fetchStats();
  }, []);

  const healthVariant = (status: string) => {
    if (status === 'healthy') return 'success' as const;
    if (status === 'degraded') return 'warning' as const;
    return 'error' as const;
  };

  return (
    <div>
      <AdminPageHeader
        title={t('admin.system.title')}
        actions={<button onClick={() => { fetchHealth(); fetchStats(); }} className="px-4 py-2 text-sm rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-ui">Refresh</button>}
      />

      {/* Health Status */}
      <h2 className="text-lg font-semibold text-content-primary mb-3">{t('admin.system.health')}</h2>
      {healthLoading ? (
        <div className="rounded-xl border border-border-default bg-surface-elevated p-8 flex items-center justify-center mb-6">
          <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : health ? (
        <div className="rounded-xl border border-border-default bg-surface-elevated p-6 mb-6">
          <div className="flex items-center gap-4 mb-4">
            <AdminBadge variant={healthVariant(health.status)}>{health.status.toUpperCase()}</AdminBadge>
            <span className="text-sm text-content-secondary">v{health.version}</span>
            <span className="text-sm text-content-secondary">{health.environment}</span>
          </div>
          {health.checks && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(health.checks).map(([name, check]) => (
                <div key={name} className="flex items-center justify-between p-3 rounded-lg bg-surface-secondary">
                  <span className="text-sm font-medium text-content-primary">{name}</span>
                  <AdminBadge variant={healthVariant(check.status)}>{check.status}</AdminBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border-default bg-surface-elevated p-8 text-center text-sm text-content-secondary mb-6">
          Unable to load health status
        </div>
      )}

      {/* System Stats */}
      <h2 className="text-lg font-semibold text-content-primary mb-3">{t('admin.system.stats')}</h2>
      {statsLoading ? (
        <div className="rounded-xl border border-border-default bg-surface-elevated p-8 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminCard label={t('admin.system.total_employees')} value={stats.total_employees} />
          <AdminCard label={t('admin.system.active_employees')} value={stats.active_employees} />
          <AdminCard label={t('admin.system.total_expenses')} value={stats.total_expenses} />
          <AdminCard label={t('admin.system.total_glossary')} value={stats.total_glossary_entries} />
          <AdminCard label={t('admin.system.total_corrections')} value={stats.total_corrections} />
          <AdminCard label={t('admin.system.total_ai_calls')} value={stats.total_ai_calls} />
          <AdminCard label={t('admin.system.total_ai_cost')} value={`$${stats.total_ai_cost_usd.toFixed(4)}`} />
        </div>
      ) : (
        <div className="rounded-xl border border-border-default bg-surface-elevated p-8 text-center text-sm text-content-secondary">
          Unable to load statistics
        </div>
      )}
    </div>
  );
}
