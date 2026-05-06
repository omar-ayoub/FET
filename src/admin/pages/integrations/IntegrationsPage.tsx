import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminTable } from '../../components/AdminTable';
import { AdminBadge } from '../../components/AdminBadge';
import { AdminModal } from '../../components/AdminModal';
import { AdminConfirmDialog } from '../../components/AdminConfirmDialog';
import {
  listIntegrationKeys,
  createIntegrationKey,
  revokeIntegrationKey,
  type IntegrationKeyPublic,
  type IntegrationKeyCreated,
} from '../../services/adminApiClient';

interface KeyRow {
  [key: string]: unknown;
  id: string;
  label: string;
  key_prefix: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  request_count: number;
  is_active: boolean;
}

export function IntegrationsPage() {
  const { t } = useTranslation();
  const [keys, setKeys] = useState<IntegrationKeyPublic[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [label, setLabel] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);

  const [rawKeyResult, setRawKeyResult] = useState<IntegrationKeyCreated | null>(null);
  const [showRawKey, setShowRawKey] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<IntegrationKeyPublic | null>(null);
  const [revoking, setRevoking] = useState(false);

  const fetchKeys = () => {
    setLoading(true);
    listIntegrationKeys()
      .then(setKeys)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchKeys(); }, []);

  const handleCreate = async () => {
    if (!label.trim()) return;
    setCreating(true);
    try {
      const result = await createIntegrationKey(label.trim(), expiresAt || undefined);
      setRawKeyResult(result);
      setShowCreate(false);
      setShowRawKey(true);
      setLabel('');
      setExpiresAt('');
      fetchKeys();
    } catch {
    } finally {
      setCreating(false);
    }
  };

  const handleCopyKey = () => {
    if (rawKeyResult?.raw_key) {
      navigator.clipboard.writeText(rawKeyResult.raw_key);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await revokeIntegrationKey(revokeTarget.id);
      setRevokeTarget(null);
      fetchKeys();
    } catch {
    } finally {
      setRevoking(false);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const rows: KeyRow[] = keys.map((k) => ({
    id: k.id,
    label: k.label,
    key_prefix: k.key_prefix,
    created_at: formatDate(k.created_at),
    expires_at: formatDate(k.expires_at),
    last_used_at: formatDate(k.last_used_at),
    request_count: k.request_count,
    is_active: k.is_active,
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t('admin.integrations.title')}
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            {t('admin.integrations.create_key')}
          </button>
        }
      />

      {keys.length === 0 && !loading ? (
        <p className="text-gray-500 text-sm">{t('admin.integrations.no_keys')}</p>
      ) : (
        <AdminTable
          columns={[
            { key: 'label', header: t('admin.integrations.key_label'), render: (r) => r.label },
            { key: 'key_prefix', header: t('admin.integrations.prefix'), render: (r) => <code className="text-xs">{r.key_prefix}...</code> },
            { key: 'created_at', header: t('admin.integrations.created'), render: (r) => r.created_at },
            { key: 'expires_at', header: t('admin.integrations.expires'), render: (r) => r.expires_at },
            { key: 'last_used_at', header: t('admin.integrations.last_used'), render: (r) => r.last_used_at },
            { key: 'request_count', header: t('admin.integrations.request_count'), render: (r) => String(r.request_count) },
            {
              key: 'status',
              header: t('admin.integrations.status'),
              render: (r) => r.is_active
                ? <AdminBadge variant="success">{t('admin.integrations.active')}</AdminBadge>
                : <AdminBadge variant="error">{t('admin.integrations.revoked')}</AdminBadge>,
            },
            {
              key: 'actions',
              header: '',
              render: (r) => r.is_active ? (
                <button
                  onClick={() => setRevokeTarget(keys.find(k => k.id === r.id) || null)}
                  className="text-red-600 hover:text-red-800 text-sm font-medium"
                >
                  {t('admin.integrations.revoke')}
                </button>
              ) : null,
            },
          ]}
          data={rows}
          keyField="id"
          loading={loading}
        />
      )}

      <AdminModal isOpen={showCreate} onClose={() => setShowCreate(false)} title={t('admin.integrations.create_key')}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.integrations.key_label')}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              placeholder="e.g. Google Sheets Sync"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.integrations.expires_at')}
            </label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={creating || !label.trim()}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {creating ? '...' : t('admin.integrations.create_key')}
            </button>
          </div>
        </div>
      </AdminModal>

      <AdminModal isOpen={showRawKey} onClose={() => setShowRawKey(false)} title={t('admin.integrations.create_key')}>
        <div className="space-y-4">
          <p className="text-sm text-red-600 font-medium">
            {t('admin.integrations.copy_once')}
          </p>
          <div className="bg-gray-100 p-3 rounded-lg font-mono text-sm break-all select-all">
            {rawKeyResult?.raw_key}
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleCopyKey}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Copy
            </button>
          </div>
        </div>
      </AdminModal>

      {revokeTarget && (
        <AdminConfirmDialog
          isOpen={!!revokeTarget}
          onClose={() => setRevokeTarget(null)}
          onConfirm={handleRevoke}
          title={t('admin.integrations.revoke')}
          message={t('admin.integrations.revoke_confirm')}
          confirmLabel={t('admin.integrations.revoke')}
          loading={revoking}
        />
      )}
    </div>
  );
}
