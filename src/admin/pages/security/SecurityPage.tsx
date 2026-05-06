import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { adminApi } from '../../services/adminApiClient';

interface RateLimitEntry {
  ip_address: string;
  attempt_count: number;
  latest_attempt: string;
}

interface AuditLogEntry {
  id: number;
  admin_id: number | null;
  admin_name: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export function SecurityPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'rate_limits' | 'audit'>('rate_limits');

  // Rate limits
  const [lockouts, setLockouts] = useState<RateLimitEntry[]>([]);
  const [lockoutsLoading, setLockoutsLoading] = useState(true);

  // Audit log
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditPage, setAuditPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');

  const fetchLockouts = () => {
    setLockoutsLoading(true);
    adminApi<{ lockouts: RateLimitEntry[] }>('/admin/security/rate-limits')
      .then((res) => setLockouts(res.lockouts))
      .catch(() => {})
      .finally(() => setLockoutsLoading(false));
  };

  const fetchAuditLog = () => {
    setAuditLoading(true);
    const params = new URLSearchParams({ page: String(auditPage), size: '50' });
    if (actionFilter) params.set('action', actionFilter);

    adminApi<{ entries: AuditLogEntry[]; total: number }>(`/admin/security/audit-log?${params}`)
      .then((res) => {
        setAuditEntries(res.entries);
        setAuditTotal(res.total);
      })
      .catch(() => {})
      .finally(() => setAuditLoading(false));
  };

  useEffect(() => { fetchLockouts(); }, []);
  useEffect(() => { if (tab === 'audit') fetchAuditLog(); }, [auditPage, actionFilter, tab]);

  const handleClearLockout = async (ip: string) => {
    try {
      await adminApi(`/admin/security/rate-limits/${encodeURIComponent(ip)}`, { method: 'DELETE' });
      fetchLockouts();
    } catch {
      // Error handling via adminApi
    }
  };

  const lockoutColumns = [
    { key: 'ip_address', header: t('admin.security.ip_address'), render: (l: RateLimitEntry) => (
      <code className="text-xs bg-surface-secondary px-2 py-0.5 rounded">{l.ip_address}</code>
    )},
    { key: 'attempt_count', header: t('admin.security.attempts'), render: (l: RateLimitEntry) => (
      <AdminBadge variant={l.attempt_count >= 10 ? 'error' : 'warning'}>{String(l.attempt_count)}</AdminBadge>
    )},
    { key: 'latest_attempt', header: t('admin.security.latest'), render: (l: RateLimitEntry) => new Date(l.latest_attempt).toLocaleString() },
    { key: 'actions', header: '', render: (l: RateLimitEntry) => (
      <button
        onClick={(e) => { e.stopPropagation(); handleClearLockout(l.ip_address); }}
        className="text-xs text-red-500 hover:underline"
      >
        {t('admin.security.clear')}
      </button>
    )},
  ];

  const actionColor = (action: string) => {
    if (action.includes('delete') || action.includes('clear')) return 'error' as const;
    if (action.includes('create') || action.includes('login')) return 'success' as const;
    if (action.includes('update')) return 'warning' as const;
    return 'neutral' as const;
  };

  const auditColumns = [
    { key: 'admin', header: t('admin.security.admin_name'), render: (e: AuditLogEntry) => e.admin_name || `Admin #${e.admin_id}` },
    { key: 'action', header: t('admin.security.action'), render: (e: AuditLogEntry) => (
      <AdminBadge variant={actionColor(e.action)}>{e.action}</AdminBadge>
    )},
    { key: 'target', header: t('admin.security.target'), render: (e: AuditLogEntry) => (
      <span className="text-xs">{e.target_type}{e.target_id ? ` #${e.target_id}` : ''}</span>
    )},
    { key: 'ip', header: t('admin.security.ip_address'), render: (e: AuditLogEntry) => (
      <code className="text-xs">{e.ip_address || '-'}</code>
    )},
    { key: 'timestamp', header: t('admin.security.timestamp'), render: (e: AuditLogEntry) => new Date(e.created_at).toLocaleString() },
  ];

  return (
    <div>
      <AdminPageHeader title={t('admin.security.title')} />

      {/* Tab switcher */}
      <div className="flex gap-1 mb-4 bg-surface-secondary rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab('rate_limits')}
          className={`px-4 py-2 text-sm rounded-md transition-ui ${tab === 'rate_limits' ? 'bg-surface-elevated text-content-primary shadow-sm' : 'text-content-secondary hover:text-content-primary'}`}
        >
          {t('admin.security.rate_limits')}
        </button>
        <button
          onClick={() => setTab('audit')}
          className={`px-4 py-2 text-sm rounded-md transition-ui ${tab === 'audit' ? 'bg-surface-elevated text-content-primary shadow-sm' : 'text-content-secondary hover:text-content-primary'}`}
        >
          {t('admin.security.audit_log')}
        </button>
      </div>

      {tab === 'rate_limits' ? (
        <>
          {lockouts.length === 0 && !lockoutsLoading && (
            <div className="rounded-xl border border-border-default bg-surface-elevated p-8 text-center text-sm text-content-secondary">
              No active lockouts — all clear.
            </div>
          )}
          {(lockoutsLoading || lockouts.length > 0) && (
            <AdminTable columns={lockoutColumns} data={lockouts} keyField="ip_address" loading={lockoutsLoading} />
          )}
        </>
      ) : (
        <>
          {/* Action filter */}
          <div className="flex gap-3 mb-4">
            <select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setAuditPage(1); }}
              className="px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
            >
              <option value="">All Actions</option>
              <option value="admin.login">Login</option>
              <option value="employee.create">Employee Create</option>
              <option value="employee.update">Employee Update</option>
              <option value="config.update">Config Update</option>
              <option value="glossary.create">Glossary Create</option>
              <option value="glossary.update">Glossary Update</option>
              <option value="glossary.delete">Glossary Delete</option>
              <option value="security.clear_rate_limit">Clear Rate Limit</option>
            </select>
          </div>

          <AdminTable columns={auditColumns} data={auditEntries} keyField="id" loading={auditLoading} />

          {auditTotal > 50 && (
            <div className="flex items-center justify-center gap-3 mt-4">
              <button onClick={() => setAuditPage(Math.max(1, auditPage - 1))} disabled={auditPage === 1} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&larr;</button>
              <span className="text-sm text-content-secondary">Page {auditPage} of {Math.ceil(auditTotal / 50)}</span>
              <button onClick={() => setAuditPage(auditPage + 1)} disabled={auditPage * 50 >= auditTotal} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&rarr;</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
