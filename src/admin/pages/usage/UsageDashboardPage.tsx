import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminCard } from '../../components/AdminCard';
import { AdminTable } from '../../components/AdminTable';
import { adminApi } from '../../services/adminApiClient';

interface SummaryItem {
  employee_id: number | null;
  employee_name: string | null;
  model: string;
  call_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_tokens: number;
  total_cost_usd: number;
}

interface OperationItem {
  operation: string;
  call_count: number;
  total_tokens: number;
  total_cost_usd: number;
}

interface Totals {
  total_calls: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_tokens: number;
  total_cost_usd: number;
}

export function UsageDashboardPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<SummaryItem[]>([]);
  const [operations, setOperations] = useState<OperationItem[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminApi<{ summary: SummaryItem[] }>('/admin/usage/summary'),
      adminApi<{ operations: OperationItem[] }>('/admin/usage/by-operation'),
      adminApi<Totals>('/admin/usage/totals'),
    ])
      .then(([s, o, tot]) => {
        setSummary(s.summary);
        setOperations(o.operations);
        setTotals(tot);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const summaryColumns = [
    { key: 'employee', header: t('admin.usage.employee'), render: (r: SummaryItem) => r.employee_name || `#${r.employee_id}` },
    { key: 'model', header: t('admin.usage.model'), render: (r: SummaryItem) => <span className="font-mono text-xs">{r.model}</span> },
    { key: 'calls', header: t('admin.usage.calls'), render: (r: SummaryItem) => r.call_count },
    { key: 'tokens', header: t('admin.usage.total_tokens'), render: (r: SummaryItem) => r.total_tokens.toLocaleString() },
    { key: 'cost', header: t('admin.usage.cost'), render: (r: SummaryItem) => `$${r.total_cost_usd.toFixed(4)}` },
  ];

  const opColumns = [
    { key: 'operation', header: t('admin.usage.operation'), render: (r: OperationItem) => r.operation },
    { key: 'calls', header: t('admin.usage.calls'), render: (r: OperationItem) => r.call_count },
    { key: 'tokens', header: t('admin.usage.total_tokens'), render: (r: OperationItem) => r.total_tokens.toLocaleString() },
    { key: 'cost', header: t('admin.usage.cost'), render: (r: OperationItem) => `$${r.total_cost_usd.toFixed(4)}` },
  ];

  return (
    <div>
      <AdminPageHeader title={t('admin.usage.title')} />

      {/* Totals cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
        <AdminCard label={t('admin.usage.total_calls')} value={totals?.total_calls ?? '...'} />
        <AdminCard label={t('admin.usage.input_tokens')} value={totals?.total_input_tokens.toLocaleString() ?? '...'} />
        <AdminCard label={t('admin.usage.output_tokens')} value={totals?.total_output_tokens.toLocaleString() ?? '...'} />
        <AdminCard label={t('admin.usage.total_cost')} value={totals ? `$${totals.total_cost_usd.toFixed(4)}` : '...'} />
      </div>

      {/* By employee */}
      <h3 className="text-sm font-medium text-content-secondary mb-3">{t('admin.usage.summary')}</h3>
      <div className="mb-8">
        <AdminTable columns={summaryColumns} data={summary} keyField="employee_id" loading={loading} />
      </div>

      {/* By operation */}
      <h3 className="text-sm font-medium text-content-secondary mb-3">{t('admin.usage.by_operation')}</h3>
      <AdminTable columns={opColumns} data={operations} keyField="operation" loading={loading} />
    </div>
  );
}
