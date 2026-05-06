import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { AdminBadge } from '../../components/AdminBadge';
import { adminApi, adminFetch } from '../../services/adminApiClient';

interface CorrectionDetail {
  field_name: string;
  ai_value: string | null;
  human_value: string | null;
  created_at: string;
}

interface ExpenseDetail {
  id: number;
  device_uuid: string;
  employee_id: number;
  employee_name: string | null;
  amount: number | null;
  currency: string;
  vendor: string | null;
  category: string | null;
  project: string | null;
  notes: string | null;
  status: string;
  raw_transcription: string | null;
  audio_path: string | null;
  image_path: string | null;
  latitude: number | null;
  longitude: number | null;
  location_accuracy: number | null;
  location_captured_at: string | null;
  corrections: CorrectionDetail[];
  created_at: string;
  updated_at: string;
}

export function ExpenseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [expense, setExpense] = useState<ExpenseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    adminApi<ExpenseDetail>(`/admin/expenses/${id}`)
      .then((data) => {
        setExpense(data);
        if (data.audio_path) {
          adminFetch(`/admin/expenses/${id}/media/audio`)
            .then((r) => r.blob())
            .then((b) => setAudioUrl(URL.createObjectURL(b)))
            .catch(() => {});
        }
        if (data.image_path) {
          adminFetch(`/admin/expenses/${id}/media/image`)
            .then((r) => r.blob())
            .then((b) => setImageUrl(URL.createObjectURL(b)))
            .catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => {
      setAudioUrl((u) => { if (u) URL.revokeObjectURL(u); return null; });
      setImageUrl((u) => { if (u) URL.revokeObjectURL(u); return null; });
    };
  }, [id]);

  if (loading || !expense) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const fields = [
    { label: t('admin.expenses.employee'), value: expense.employee_name || `#${expense.employee_id}` },
    { label: t('admin.expenses.amount'), value: expense.amount ? `${expense.amount} ${expense.currency}` : '-' },
    { label: t('admin.expenses.vendor'), value: expense.vendor || '-' },
    { label: t('admin.expenses.category'), value: expense.category || '-' },
    { label: 'Project', value: expense.project || '-' },
    { label: 'Notes', value: expense.notes || '-' },
    { label: t('admin.expenses.status'), value: expense.status },
    { label: t('admin.expenses.date'), value: new Date(expense.created_at).toLocaleString() },
  ];

  return (
    <div>
      <AdminPageHeader
        title={`${t('admin.expenses.detail_title')} #${expense.id}`}
        actions={
          <button onClick={() => navigate('/admin/expenses')} className="text-sm text-primary-600 hover:underline">
            &larr; Back
          </button>
        }
      />

      {/* Fields grid */}
      <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {fields.map((f) => (
            <div key={f.label}>
              <span className="text-xs text-content-secondary">{f.label}</span>
              <p className="text-sm text-content-primary font-medium">{f.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Transcription */}
      {expense.raw_transcription && (
        <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
          <h3 className="text-sm font-medium text-content-secondary mb-2">{t('admin.expenses.transcription')}</h3>
          <p className="text-sm text-content-primary bg-surface-secondary rounded-lg p-4" dir="auto">
            {expense.raw_transcription}
          </p>
        </div>
      )}

      {/* Audio */}
      {expense.audio_path && (
        <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
          <h3 className="text-sm font-medium text-content-secondary mb-3">Voice Recording</h3>
          {audioUrl
            ? <audio controls className="w-full" src={audioUrl} preload="metadata" />
            : <p className="text-sm text-content-secondary">Loading audio…</p>
          }
        </div>
      )}

      {/* Image */}
      {expense.image_path && (
        <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
          <h3 className="text-sm font-medium text-content-secondary mb-3">Receipt Image</h3>
          {imageUrl
            ? <img src={imageUrl} alt="Receipt" className="max-w-full rounded-lg border border-border-default" />
            : <p className="text-sm text-content-secondary">Loading image…</p>
          }
        </div>
      )}

      {/* Location */}
      <div className="rounded-xl bg-surface-elevated border border-border-default p-6 mb-6">
        <h3 className="text-sm font-medium text-content-secondary mb-3">Location</h3>
        {expense.latitude != null && expense.longitude != null ? (
          <div>
            <iframe
              title="Expense location"
              src={`https://www.google.com/maps?q=${expense.latitude},${expense.longitude}&z=16&output=embed`}
              className="w-full h-72 rounded-lg border border-border-default"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs text-content-secondary">
              <span>
                {expense.latitude.toFixed(6)}, {expense.longitude.toFixed(6)}
                {expense.location_accuracy != null && (
                  <> &middot; ±{Math.round(expense.location_accuracy)} m</>
                )}
                {expense.location_captured_at && (
                  <> &middot; {new Date(expense.location_captured_at).toLocaleString()}</>
                )}
              </span>
              <a
                href={`https://www.google.com/maps?q=${expense.latitude},${expense.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-600 hover:underline"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
        ) : (
          <p className="text-sm text-content-secondary">Location not captured</p>
        )}
      </div>

      {/* Corrections */}
      {expense.corrections.length > 0 && (
        <div className="rounded-xl bg-surface-elevated border border-border-default p-6">
          <h3 className="text-sm font-medium text-content-secondary mb-3">{t('admin.expenses.corrections')}</h3>
          <div className="space-y-2">
            {expense.corrections.map((c, i) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                <AdminBadge variant="neutral">{c.field_name}</AdminBadge>
                <span className="text-red-500 line-through" dir="auto">{c.ai_value || '-'}</span>
                <span className="text-content-secondary">&rarr;</span>
                <span className="text-green-600 dark:text-green-400 font-medium" dir="auto">{c.human_value || '-'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
