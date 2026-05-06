import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminCard } from '../../components/AdminCard';
import { adminApi } from '../../services/adminApiClient';

interface CorrectionItem {
  id: number;
  expense_device_uuid: string;
  field_name: string;
  ai_value: string | null;
  human_value: string | null;
  employee_id: number;
  employee_name: string | null;
  created_at: string;
}

interface CorrectionPattern {
  field_name: string;
  ai_value: string;
  human_value: string;
  frequency: number;
}

export function CorrectionsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'patterns' | 'all'>('patterns');

  // Patterns tab
  const [patterns, setPatterns] = useState<CorrectionPattern[]>([]);
  const [patternsLoading, setPatternsLoading] = useState(true);

  // All corrections tab
  const [corrections, setCorrections] = useState<CorrectionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [fieldFilter, setFieldFilter] = useState('');

  useEffect(() => {
    setPatternsLoading(true);
    adminApi<{ patterns: CorrectionPattern[] }>('/admin/corrections/patterns')
      .then((res) => setPatterns(res.patterns))
      .catch(() => {})
      .finally(() => setPatternsLoading(false));
  }, []);

  const fetchCorrections = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: '20' });
    if (fieldFilter) params.set('field_name', fieldFilter);

    adminApi<{ corrections: CorrectionItem[]; total: number }>(`/admin/corrections?${params}`)
      .then((res) => {
        setCorrections(res.corrections);
        setTotal(res.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (tab === 'all') fetchCorrections(); }, [page, fieldFilter, tab]);

  // Aggregate stats from patterns
  const totalPatterns = patterns.length;
  const topField = patterns.length > 0
    ? patterns.reduce((acc, p) => {
        acc[p.field_name] = (acc[p.field_name] || 0) + p.frequency;
        return acc;
      }, {} as Record<string, number>)
    : {};
  const mostCorrectedField = Object.entries(topField).sort((a, b) => b[1] - a[1])[0];

  const patternColumns = [
    { key: 'field_name', header: t('admin.corrections.field'), render: (p: CorrectionPattern) => (
      <AdminBadge variant="neutral">{p.field_name}</AdminBadge>
    )},
    { key: 'ai_value', header: t('admin.corrections.ai_value'), render: (p: CorrectionPattern) => (
      <span className="text-red-500 line-through text-xs" dir="auto">{p.ai_value || '-'}</span>
    )},
    { key: 'human_value', header: t('admin.corrections.human_value'), render: (p: CorrectionPattern) => (
      <span className="text-green-600 font-medium text-xs" dir="auto">{p.human_value || '-'}</span>
    )},
    { key: 'frequency', header: t('admin.corrections.frequency'), render: (p: CorrectionPattern) => (
      <AdminBadge variant={p.frequency >= 5 ? 'error' : p.frequency >= 2 ? 'warning' : 'neutral'}>{String(p.frequency)}</AdminBadge>
    )},
  ];

  const correctionColumns = [
    { key: 'employee', header: t('admin.corrections.employee'), render: (c: CorrectionItem) => c.employee_name || `#${c.employee_id}` },
    { key: 'field_name', header: t('admin.corrections.field'), render: (c: CorrectionItem) => (
      <AdminBadge variant="neutral">{c.field_name}</AdminBadge>
    )},
    { key: 'ai_value', header: t('admin.corrections.ai_value'), render: (c: CorrectionItem) => (
      <span className="text-xs text-red-500" dir="auto">{c.ai_value || '-'}</span>
    )},
    { key: 'human_value', header: t('admin.corrections.human_value'), render: (c: CorrectionItem) => (
      <span className="text-xs text-green-600" dir="auto">{c.human_value || '-'}</span>
    )},
    { key: 'date', header: 'Date', render: (c: CorrectionItem) => new Date(c.created_at).toLocaleDateString() },
  ];

  return (
    <div>
      <AdminPageHeader title={t('admin.corrections.title')} />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <AdminCard label="Unique Patterns" value={totalPatterns} />
        <AdminCard label="Most Corrected" value={mostCorrectedField ? `${mostCorrectedField[0]} (${mostCorrectedField[1]}x)` : '-'} />
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 mb-4 bg-surface-secondary rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab('patterns')}
          className={`px-4 py-2 text-sm rounded-md transition-ui ${tab === 'patterns' ? 'bg-surface-elevated text-content-primary shadow-sm' : 'text-content-secondary hover:text-content-primary'}`}
        >
          {t('admin.corrections.patterns')}
        </button>
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 text-sm rounded-md transition-ui ${tab === 'all' ? 'bg-surface-elevated text-content-primary shadow-sm' : 'text-content-secondary hover:text-content-primary'}`}
        >
          {t('admin.corrections.all')}
        </button>
      </div>

      {tab === 'patterns' ? (
        <AdminTable columns={patternColumns} data={patterns} keyField="ai_value" loading={patternsLoading} />
      ) : (
        <>
          {/* Field filter */}
          <div className="flex gap-3 mb-4">
            <select
              value={fieldFilter}
              onChange={(e) => { setFieldFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
            >
              <option value="">All Fields</option>
              <option value="vendor">vendor</option>
              <option value="product">product</option>
              <option value="category">category</option>
              <option value="amount">amount</option>
            </select>
          </div>

          <AdminTable columns={correctionColumns} data={corrections} keyField="id" loading={loading} />

          {total > 20 && (
            <div className="flex items-center justify-center gap-3 mt-4">
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&larr;</button>
              <span className="text-sm text-content-secondary">Page {page} of {Math.ceil(total / 20)}</span>
              <button onClick={() => setPage(page + 1)} disabled={page * 20 >= total} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&rarr;</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
