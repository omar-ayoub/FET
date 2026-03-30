import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminModal } from '../../components/AdminModal';
import { adminApi } from '../../services/adminApiClient';

interface EmployeeItem {
  id: number;
  name: string;
  is_active: boolean;
  is_admin: boolean;
  expense_count: number;
  ai_cost_total: number;
  created_at: string;
}

export function EmployeeListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', pin: '', is_admin: false, admin_password: '' });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchEmployees = () => {
    setLoading(true);
    adminApi<{ employees: EmployeeItem[] }>('/admin/employees')
      .then((res) => setEmployees(res.employees))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchEmployees(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await adminApi('/admin/employees', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          pin: form.pin,
          is_admin: form.is_admin,
          admin_password: form.is_admin ? form.admin_password : undefined,
        }),
      });
      setShowCreate(false);
      setForm({ name: '', pin: '', is_admin: false, admin_password: '' });
      fetchEmployees();
    } catch (err: any) {
      setCreateError(err?.detail || 'Failed to create employee');
    }
    setCreating(false);
  };

  const columns = [
    { key: 'name', header: t('admin.employees.name'), render: (e: EmployeeItem) => <span className="font-medium">{e.name}</span> },
    { key: 'status', header: t('admin.employees.status'), render: (e: EmployeeItem) => (
      <AdminBadge variant={e.is_active ? 'success' : 'neutral'}>
        {e.is_active ? t('admin.employees.active') : t('admin.employees.inactive')}
      </AdminBadge>
    )},
    { key: 'role', header: t('admin.employees.role'), render: (e: EmployeeItem) => (
      <AdminBadge variant={e.is_admin ? 'info' : 'neutral'}>
        {e.is_admin ? t('admin.employees.admin') : t('admin.employees.user')}
      </AdminBadge>
    )},
    { key: 'expenses', header: t('admin.employees.expenses'), render: (e: EmployeeItem) => e.expense_count },
    { key: 'ai_cost', header: t('admin.employees.ai_cost'), render: (e: EmployeeItem) => `$${e.ai_cost_total.toFixed(4)}` },
    { key: 'created_at', header: t('admin.employees.created'), render: (e: EmployeeItem) => new Date(e.created_at).toLocaleDateString() },
  ];

  return (
    <div>
      <AdminPageHeader
        title={t('admin.employees.title')}
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-ui"
          >
            {t('admin.employees.create')}
          </button>
        }
      />

      <AdminTable
        columns={columns}
        data={employees}
        keyField="id"
        onRowClick={(e) => navigate(`/admin/employees/${e.id}`)}
        loading={loading}
        emptyMessage="No employees found"
      />

      {/* Create modal */}
      <AdminModal isOpen={showCreate} onClose={() => setShowCreate(false)} title={t('admin.employees.create_title')}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-content-secondary mb-1">{t('admin.employees.name_label')}</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-content-secondary mb-1">{t('admin.employees.pin_label')}</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={form.pin}
              onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, '').slice(0, 4) })}
              className="w-full px-3 py-2 rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input text-center tracking-[0.5em] font-mono"
              required
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_admin"
              checked={form.is_admin}
              onChange={(e) => setForm({ ...form, is_admin: e.target.checked })}
              className="rounded"
            />
            <label htmlFor="is_admin" className="text-sm text-content-primary">{t('admin.employees.is_admin_label')}</label>
          </div>
          {form.is_admin && (
            <div>
              <label className="block text-sm font-medium text-content-secondary mb-1">{t('admin.employees.admin_password_label')}</label>
              <input
                type="password"
                value={form.admin_password}
                onChange={(e) => setForm({ ...form, admin_password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
                minLength={6}
                required={form.is_admin}
              />
            </div>
          )}
          {createError && <p className="text-sm text-red-600 dark:text-red-400">{createError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm rounded-lg border border-border-default text-content-primary hover:bg-surface-secondary transition-ui">
              Cancel
            </button>
            <button type="submit" disabled={creating || form.pin.length !== 4 || !form.name} className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-ui">
              {creating ? '...' : t('admin.employees.save')}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
