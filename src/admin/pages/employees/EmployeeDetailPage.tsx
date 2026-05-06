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
  email: string | null;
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
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [editForm, setEditForm] = useState({ name: '', is_active: true, new_pin: '', new_password: '', notify_email: '' });

  useEffect(() => {
    if (!id) return;
    Promise.all([
      adminApi<EmployeeDetail>(`/admin/employees/${id}`),
      adminApi<{ expenses: ExpenseItem[] }>(`/admin/employees/${id}/expenses?size=50`),
    ])
      .then(([emp, exps]) => {
        setEmployee(emp);
        setExpenses(exps.expenses);
        setEditForm({ name: emp.name, is_active: emp.is_active, new_pin: '', new_password: '', notify_email: '' });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);
    setSaveMsg('');
    try {
      const body: Record<string, unknown> = {};
      if (editForm.name !== employee?.name) body.name = editForm.name;
      if (editForm.is_active !== employee?.is_active) body.is_active = editForm.is_active;
      if (editForm.new_pin && editForm.new_pin.length === 4) body.new_pin = editForm.new_pin;
      if (editForm.new_password && editForm.new_password.length >= 6) {
        body.new_password = editForm.new_password;
        if (editForm.notify_email) body.notify_email = editForm.notify_email;
      }

      const updated = await adminApi<EmployeeDetail>(`/admin/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setEmployee(updated);
      setEditForm({ name: updated.name, is_active: updated.is_active, new_pin: '', new_password: '', notify_email: '' });
      setSaveMsg(t('admin.employees.save') + ' ✓');
      setTimeout(() => setSaveMsg(''), 3000);
    } catch {
      setSaveMsg('Failed to save');
    }
    setSaving(false);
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

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <AdminCard label={t('admin.employees.email')} value={employee.email || '-'} />
        <AdminCard label={t('admin.employees.expenses')} value={employee.expense_count} />
        <AdminCard label={t('admin.employees.ai_cost')} value={`$${employee.ai_cost_total.toFixed(4)}`} />
        <AdminCard label={t('admin.employees.status')} value={
          <AdminBadge variant={employee.is_active ? 'success' : 'neutral'}>
            {employee.is_active ? t('admin.employees.active') : t('admin.employees.inactive')}
          </AdminBadge>
        } />
      </div>

      {/* Edit section */}
      <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6 space-y-4">
        <h3 className="text-sm font-medium text-content-secondary">{t('admin.employees.edit')}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        </div>

        {/* Password reset section */}
        <div className="border-t border-border-default pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-content-secondary mb-1">{t('admin.employees.new_password_label')}</label>
            <input
              type="text"
              value={editForm.new_password}
              onChange={(e) => setEditForm({ ...editForm, new_password: e.target.value })}
              placeholder="Min 6 characters"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-content-secondary mb-1">{t('admin.employees.notify_email_label')}</label>
            <input
              type="email"
              value={editForm.notify_email}
              onChange={(e) => setEditForm({ ...editForm, notify_email: e.target.value })}
              placeholder={t('admin.employees.notify_email_placeholder')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={() => setEditForm({ ...editForm, is_active: !editForm.is_active })}
            className={`px-3 py-2 text-sm rounded-lg border transition-ui ${
              editForm.is_active
                ? 'border-red-300 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
                : 'border-green-300 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20'
            }`}
          >
            {editForm.is_active ? t('admin.employees.deactivate') : t('admin.employees.activate')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-ui"
          >
            {saving ? '...' : t('admin.employees.save')}
          </button>
          {saveMsg && <span className="text-sm text-green-600 dark:text-green-400">{saveMsg}</span>}
        </div>
      </div>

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
