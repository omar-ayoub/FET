import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminModal } from '../../components/AdminModal';
import { AdminConfirmDialog } from '../../components/AdminConfirmDialog';
import { adminApi } from '../../services/adminApiClient';

interface GlossaryItem {
  id: number;
  field_name: string;
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  is_active: boolean;
  last_used_at: string | null;
}

const FIELD_OPTIONS = ['vendor', 'product', 'category'];

export function GlossaryPage() {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<GlossaryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [fieldFilter, setFieldFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<GlossaryItem | null>(null);
  const [formData, setFormData] = useState({ field_name: 'vendor', canonical_value: '', aliases: '', is_active: true });
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<GlossaryItem | null>(null);

  const fetchEntries = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: '20' });
    if (fieldFilter) params.set('field_name', fieldFilter);
    if (searchTerm) params.set('search', searchTerm);

    adminApi<{ entries: GlossaryItem[]; total: number }>(`/admin/glossary?${params}`)
      .then((res) => {
        setEntries(res.entries);
        setTotal(res.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchEntries(); }, [page, fieldFilter]);

  const openCreate = () => {
    setEditingEntry(null);
    setFormData({ field_name: 'vendor', canonical_value: '', aliases: '', is_active: true });
    setShowModal(true);
  };

  const openEdit = (entry: GlossaryItem) => {
    setEditingEntry(entry);
    setFormData({
      field_name: entry.field_name,
      canonical_value: entry.canonical_value,
      aliases: entry.aliases.join(', '),
      is_active: entry.is_active,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const aliasesArr = formData.aliases
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    try {
      if (editingEntry) {
        await adminApi(`/admin/glossary/${editingEntry.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            canonical_value: formData.canonical_value,
            aliases: aliasesArr,
            is_active: formData.is_active,
          }),
        });
      } else {
        await adminApi('/admin/glossary', {
          method: 'POST',
          body: JSON.stringify({
            field_name: formData.field_name,
            canonical_value: formData.canonical_value,
            aliases: aliasesArr,
            is_active: formData.is_active,
          }),
        });
      }
      setShowModal(false);
      fetchEntries();
    } catch {
      // Error handling via adminApi
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminApi(`/admin/glossary/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      fetchEntries();
    } catch {
      // Error handling via adminApi
    }
  };

  const columns = [
    { key: 'field_name', header: t('admin.glossary.field_name'), render: (e: GlossaryItem) => (
      <AdminBadge variant="neutral">{e.field_name}</AdminBadge>
    )},
    { key: 'canonical_value', header: t('admin.glossary.canonical_value'), render: (e: GlossaryItem) => (
      <span className="font-medium" dir="auto">{e.canonical_value}</span>
    )},
    { key: 'aliases', header: t('admin.glossary.aliases'), render: (e: GlossaryItem) => (
      <span className="text-xs text-content-secondary" dir="auto">{e.aliases.join(', ') || '-'}</span>
    )},
    { key: 'usage_count', header: t('admin.glossary.usage_count'), render: (e: GlossaryItem) => e.usage_count },
    { key: 'is_active', header: t('admin.glossary.is_active'), render: (e: GlossaryItem) => (
      <AdminBadge variant={e.is_active ? 'success' : 'error'}>{e.is_active ? 'Active' : 'Inactive'}</AdminBadge>
    )},
    { key: 'actions', header: '', render: (e: GlossaryItem) => (
      <div className="flex gap-2">
        <button onClick={(ev) => { ev.stopPropagation(); openEdit(e); }} className="text-xs text-primary-500 hover:underline">{t('admin.glossary.edit')}</button>
        <button onClick={(ev) => { ev.stopPropagation(); setDeleteTarget(e); }} className="text-xs text-red-500 hover:underline">{t('admin.glossary.delete')}</button>
      </div>
    )},
  ];

  return (
    <div>
      <AdminPageHeader
        title={t('admin.glossary.title')}
        actions={<button onClick={openCreate} className="px-4 py-2 text-sm rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-ui">{t('admin.glossary.create')}</button>}
      />

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <select
          value={fieldFilter}
          onChange={(e) => { setFieldFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
        >
          <option value="">All Fields</option>
          {FIELD_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); fetchEntries(); } }}
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
        />
      </div>

      <AdminTable columns={columns} data={entries} keyField="id" loading={loading} />

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&larr;</button>
          <span className="text-sm text-content-secondary">Page {page} of {Math.ceil(total / 20)}</span>
          <button onClick={() => setPage(page + 1)} disabled={page * 20 >= total} className="px-3 py-1.5 text-sm rounded-lg border border-border-default disabled:opacity-50 transition-ui">&rarr;</button>
        </div>
      )}

      {/* Create/Edit Modal */}
      <AdminModal open={showModal} onClose={() => setShowModal(false)} title={editingEntry ? t('admin.glossary.edit') : t('admin.glossary.create')}>
        <div className="space-y-4">
          {!editingEntry && (
            <div>
              <label className="block text-sm font-medium text-content-primary mb-1">{t('admin.glossary.field_name')}</label>
              <select
                value={formData.field_name}
                onChange={(e) => setFormData({ ...formData, field_name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
              >
                {FIELD_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">{t('admin.glossary.canonical_value')}</label>
            <input
              type="text"
              value={formData.canonical_value}
              onChange={(e) => setFormData({ ...formData, canonical_value: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
              dir="auto"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">{t('admin.glossary.aliases')}</label>
            <input
              type="text"
              value={formData.aliases}
              onChange={(e) => setFormData({ ...formData, aliases: e.target.value })}
              placeholder="alias1, alias2, alias3"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary"
              dir="auto"
            />
            <p className="text-xs text-content-secondary mt-1">Comma-separated</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_active"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="w-4 h-4"
            />
            <label htmlFor="is_active" className="text-sm text-content-primary">{t('admin.glossary.is_active')}</label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm rounded-lg border border-border-default text-content-secondary hover:bg-surface-secondary transition-ui">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving || !formData.canonical_value} className="px-4 py-2 text-sm rounded-lg bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50 transition-ui">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </AdminModal>

      {/* Delete Confirm */}
      <AdminConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t('admin.glossary.delete')}
        message={t('admin.glossary.confirm_delete')}
        confirmLabel={t('admin.glossary.delete')}
        variant="danger"
      />
    </div>
  );
}
