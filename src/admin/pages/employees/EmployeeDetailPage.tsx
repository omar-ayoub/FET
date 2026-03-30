import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminCard } from '../../components/AdminCard';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminTable } from '../../components/AdminTable';
import { adminApi } from '../../services/adminApiClient';

interface EmployeeDetail {
  id: number;
  name: string;
  is_active: boolean;
  is_admin: boolean;
  expense_count: number;
  ai_cost_total: number;
  created_at: string;
  updated_at: string;
}

interface ExpenseItem {
  id: number;
  device_uuid: string;
  amount: number | null;
  vendor: string | null;
  category: string | null;
  status: string;
  raw_transcription: string | null;
  created_at: string;
}

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', is_active: true, new_pin: '' });

  useEffect(() => {
    if (!id) return;
    Promise.all([
      adminApi<EmployeeDetail>(`/admin/employees/${id}`),
      adminApi<{ expenses: ExpenseItem[] }>(`/admin/employees/${id}/expenses?size=50`),
    ])
      .then(([emp, exps]) => {
        setEmployee(emp);
        setExpenses(exps.expenses);
        setEditForm({ name: emp.name, is_active: emp.is_active, new_pin: '' });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    if (!id) return;
    setEditing(true);
    try {
      const body: any = {};
      if (editForm.name !== employee?.name) body.name = editForm.name;
      if (editForm.is_active !== employee?.is_active) body.is_active = editForm.is_active;
      if (editForm.new_pin && editForm.new_pin.length === 4) body.new_pin = editForm.new_pin;

      const updated = await adminApi<EmployeeDetail>(`/admin/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setEmployee(updated);
      setEditing(false);
    } catch {
      setEditing(false);
    }
  };

  if (loading || !employee) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const expenseColumns = [
    { key: 'amount', header: t('admin.expenses.amount'), render: (e: ExpenseItem) => e.amount ? `${e.amount} EGP` : '-' },
    { key: 'vendor', header: t('admin.expenses.vendor'), render: (e: ExpenseItem) => e.vendor || '-' },
    { key: 'category', header: t('admin.expenses.category'), render: (e: ExpenseItem) => e.category || '-' },
    { key: 'status', header: t('admin.expenses.status'), render: (e: ExpenseItem) => (
      <AdminBadge variant={e.status === 'completed' ? 'success' : e.status === 'failed' ? 'error' : 'neutral'}>
        {e.status}
      </AdminBadge>
    )},
    { key: 'transcription', header: t('admin.expenses.transcription'), render: (e: ExpenseItem) => (
      <span className="max-w-xs truncate block">{e.raw_transcription || '-'}</span>
    )},
    { key: 'created_at', header: t('admin.expenses.date'), render: (e: ExpenseItem) => new Date(e.created_at).toLocaleDateString() },
  ];

  return (
    <div>
      <AdminPageHeader
        title={`${t('admin.employees.detail_title')}: ${employee.name}`}
        actions={
          <button onClick={() => navigate('/admin/employees')} className="text-sm text-primary-600 hover:underline">
            &larr; Back
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <AdminCard label={t('admin.employees.expenses')} value={employee.expense_count} />
        <AdminCard label={t('admin.employees.ai_cost')} value={`$${employee.ai_cost_total.toFixed(4)}`} />
        <AdminCard label={t('admin.employees.status')} value={employee.is_active ? t('admin.employees.active') : t('admin.employees.inactive')} />
      </div>

      {/* Edit section */}
      <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
        <h3 className="text-sm font-medium text-content-secondary mb-4">{t('admin.employees.edit')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-content-secondary mb-1">{t('admin.employees.name_label')}</label>
            <input
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
            />
          </div>
          <div>
            <label className="block text-xs text-content-secondary mb-1">{t('admin.employees.reset_pin')}</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={editForm.new_pin}
              onChange={(e) => setEditForm({ ...editForm, new_pin: e.target.value.replace(/\D/g, '').slice(0, 4) })}
              placeholder="****"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input text-center tracking-[0.5em] font-mono"
            />
          </div>
          <div className="flex items-end gap-3">
            <button
              onClick={() => setEditForm({ ...editForm, is_active: !editForm.is_active })}
              className={`px-3 py-2 text-sm rounded-lg border transition-ui ${
                editForm.is_active
                  ? 'border-green-300 text-green-700 dark:text-green-400'
                  : 'border-red-300 text-red-700 dark:text-red-400'
              }`}
            >
              {editForm.is_active ? t('admin.employees.deactivate') : t('admin.employees.activate')}
            </button>
            <button
              onClick={handleSave}
              disabled={editing}
              className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-ui"
            >
              {t('admin.employees.save')}
            </button>
          </div>
        </div>
      </div>

      {/* Expense history */}
      <h3 className="text-sm font-medium text-content-secondary mb-3">{t('admin.expenses.title')}</h3>
      <AdminTable
        columns={expenseColumns}
        data={expenses}
        keyField="id"
        onRowClick={(e) => navigate(`/admin/expenses/${e.id}`)}
        emptyMessage="No expenses"
      />
    </div>
  );
}
