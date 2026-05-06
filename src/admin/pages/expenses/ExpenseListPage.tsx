import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminCard } from '../../components/AdminCard';
import { adminApi } from '../../services/adminApiClient';

interface ExpenseItem {
  id: number;
  device_uuid: string;
  employee_id: number;
  employee_name: string | null;
  amount: number | null;
  vendor: string | null;
  category: string | null;
  status: string;
  raw_transcription: string | null;
  created_at: string;
}

interface ExpenseStats {
  total_count: number;
  by_status: Record<string, number>;
  total_amount: number;
}

export function ExpenseListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<ExpenseStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchExpenses = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: '20' });
    if (statusFilter) params.set('status', statusFilter);
    if (searchTerm) params.set('search', searchTerm);

    adminApi<{ expenses: ExpenseItem[]; total: number }>(`/admin/expenses?${params}`)
      .then((res) => {
        setExpenses(res.expenses);
        setTotal(res.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchExpenses(); }, [page, statusFilter]);
  useEffect(() => {
    adminApi<ExpenseStats>('/admin/expenses/stats').then(setStats).catch(() => {});
  }, []);

  const statusVariant = (s: string) => {
    if (s === 'completed') return 'success' as const;
    if (s === 'failed') return 'error' as const;
    if (s === 'processing') return 'warning' as const;
    return 'neutral' as const;
  };

  const columns = [
    { key: 'employee', header: t('admin.expenses.employee'), render: (e: ExpenseItem) => e.employee_name || `#${e.employee_id}` },
    { key: 'amount', header: t('admin.expenses.amount'), render: (e: ExpenseItem) => e.amount ? `${e.amount} EGP` : '-' },
    { key: 'vendor', header: t('admin.expenses.vendor'), render: (e: ExpenseItem) => e.vendor || '-' },
    { key: 'category', header: t('admin.expenses.category'), render: (e: ExpenseItem) => e.category || '-' },
    { key: 'status', header: t('admin.expenses.status'), render: (e: ExpenseItem) => (
      <AdminBadge variant={statusVariant(e.status)}>{e.status}</AdminBadge>
    )},
    { key: 'transcription', header: t('admin.expenses.transcription'), render: (e: ExpenseItem) => (
      <span className="max-w-[200px] truncate block text-xs" dir="auto">{e.raw_transcription || '-'}</span>
    )},
    { key: 'date', header: t('admin.expenses.date'), render: (e: ExpenseItem) => new Date(e.created_at).toLocaleDateString() },
  ];

  return (
    <div>
      <AdminPageHeader title={t('admin.expenses.title')} />

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <AdminCard label={t('admin.expenses.stats')} value={stats.total_count} />
          <AdminCard label={t('admin.expenses.total_amount')} value={`${stats.total_amount.toLocaleString()} EGP`} />
          <AdminCard label={t('admin.expenses.by_status')} value={Object.entries(stats.by_status).map(([k, v]) => `${k}: ${v}`).join(', ')} />
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
        <input
          type="text"
          placeholder="Search vendor or transcription..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); fetchExpenses(); } }}
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
        />
      </div>

      <AdminTable
        columns={columns}
        data={expenses}
        keyField="id"
        onRowClick={(e) => navigate(`/admin/expenses/${e.id}`)}
        loading={loading}
      />

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&larr;</button>
          <span className="text-sm text-content-secondary">Page {page} of {Math.ceil(total / 20)}</span>
          <button onClick={() => setPage(page + 1)} disabled={page * 20 >= total} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&rarr;</button>
        </div>
      )}
    </div>
  );
}
