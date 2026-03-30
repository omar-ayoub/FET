import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { adminApi } from '../../services/adminApiClient';

interface ConfigEntry {
  id: number;
  config_key: string;
  config_value: any;
  description: string | null;
  category: string;
  updated_at: string | null;
}

const TABS = ['prompt', 'ai', 'feature', 'frontend'] as const;
type Tab = typeof TABS[number];

const TAB_LABELS: Record<Tab, string> = {
  prompt: 'admin.config.prompts_tab',
  ai: 'admin.config.ai_tab',
  feature: 'admin.config.features_tab',
  frontend: 'admin.config.frontend_tab',
};

export function ConfigPage() {
  const { t } = useTranslation();
  const [configs, setConfigs] = useState<ConfigEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('prompt');
  const [editValues, setEditValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    adminApi<{ configs: ConfigEntry[] }>('/admin/config')
      .then((res) => {
        setConfigs(res.configs);
        const values: Record<string, any> = {};
        res.configs.forEach((c) => { values[c.config_key] = c.config_value; });
        setEditValues(values);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (key: string) => {
    setSaving(key);
    try {
      await adminApi(`/admin/config/${key}`, {
        method: 'PUT',
        body: JSON.stringify({ config_value: editValues[key] }),
      });
      setSaved(key);
      setTimeout(() => setSaved(null), 2000);
    } catch {}
    setSaving(null);
  };

  const filteredConfigs = configs.filter((c) => c.category === activeTab);

  const renderValue = (config: ConfigEntry) => {
    const key = config.config_key;
    const value = editValues[key];

    // Boolean → toggle
    if (typeof value === 'boolean') {
      return (
        <button
          onClick={() => setEditValues({ ...editValues, [key]: !value })}
          className={`relative w-11 h-6 rounded-full transition-ui ${
            value ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'
          }`}
          role="switch"
          aria-checked={value}
        >
          <span className={`absolute top-0.5 start-0.5 w-5 h-5 rounded-full bg-white transition-transform duration-200 ${
            value ? 'translate-x-5 rtl:-translate-x-5' : ''
          }`} />
        </button>
      );
    }

    // Array (categories) → textarea as JSON
    if (Array.isArray(value)) {
      return (
        <textarea
          value={JSON.stringify(value, null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value);
              setEditValues({ ...editValues, [key]: parsed });
            } catch {}
          }}
          rows={Math.min(value.length + 2, 12)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary font-mono focus-ring-input"
        />
      );
    }

    // Number
    if (typeof value === 'number') {
      return (
        <input
          type="number"
          step="any"
          value={value}
          onChange={(e) => setEditValues({ ...editValues, [key]: Number(e.target.value) })}
          className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
        />
      );
    }

    // Long string (prompts) → textarea
    if (typeof value === 'string' && value.length > 100) {
      return (
        <textarea
          value={value}
          onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
          rows={Math.min(Math.ceil(value.length / 80), 20)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary font-mono focus-ring-input"
          dir="auto"
        />
      );
    }

    // Short string
    return (
      <input
        type="text"
        value={value ?? ''}
        onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
        className="w-full px-3 py-2 text-sm rounded-lg border border-border-default bg-surface-primary text-content-primary focus-ring-input"
        dir="auto"
      />
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader title={t('admin.config.title')} />

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-border-default">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium transition-ui border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-content-secondary hover:text-content-primary'
            }`}
          >
            {t(TAB_LABELS[tab])}
          </button>
        ))}
      </div>

      {/* Config entries */}
      <div className="space-y-4">
        {filteredConfigs.map((config) => (
          <div key={config.config_key} className="rounded-xl bg-surface-elevated border border-border-default p-5">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="text-sm font-medium text-content-primary font-mono">{config.config_key}</h4>
                {config.description && (
                  <p className="text-xs text-content-secondary mt-0.5">{config.description}</p>
                )}
              </div>
              <button
                onClick={() => handleSave(config.config_key)}
                disabled={saving === config.config_key}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-ui flex-shrink-0"
              >
                {saved === config.config_key ? t('admin.config.saved') : saving === config.config_key ? '...' : t('admin.config.save')}
              </button>
            </div>
            {renderValue(config)}
          </div>
        ))}

        {filteredConfigs.length === 0 && (
          <p className="text-sm text-content-secondary text-center py-8">No configuration entries in this category. Run the seed command first.</p>
        )}
      </div>
    </div>
  );
}
