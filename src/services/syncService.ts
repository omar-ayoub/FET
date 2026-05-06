import { db } from '../db/database';
import { logger } from './logger';
import type { LocalExpense } from '../db/types';

interface ExpenseUploadResponse {
  id: number;
  device_uuid: string;
  status: string;
  created: boolean;
}

const API_BASE_URL = '/api';

function getAuthToken(): string | null {
  return localStorage.getItem('pillars-auth-token');
}

async function apiClient<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options?.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!response.ok) {
    let errorBody: any = {};
    try {
      errorBody = await response.json();
    } catch {
      // non-JSON response (HTML error page, etc.)
    }
    const message = typeof errorBody.detail === 'string' ? errorBody.detail : `HTTP ${response.status}`;
    throw { status: response.status, message, ...errorBody };
  }
  return response.json();
}

export async function uploadExpense(expense: LocalExpense): Promise<ExpenseUploadResponse> {
  const form = new FormData();

  if (expense.audio_blob) {
    const audioExt = getExtFromMime(expense.audio_mime_type);
    form.append('audio_file', expense.audio_blob, `audio.${audioExt}`);
  }

  if (expense.image_blob) {
    form.append('image_file', expense.image_blob, 'image.jpg');
  }

  form.append('metadata', JSON.stringify({
    device_uuid: expense.device_uuid,
    employee_id: expense.employee_id,
    amount: expense.amount,
    currency: expense.currency || 'EGP',
    vendor: expense.vendor,
    category: expense.category,
    project: expense.project,
    notes: expense.notes,
    raw_transcription: expense.raw_transcription,
    latitude: expense.latitude,
    longitude: expense.longitude,
    location_accuracy: expense.location_accuracy,
    location_captured_at: expense.location_captured_at ? expense.location_captured_at.toISOString() : null,
    created_at: expense.created_at.toISOString(),
  }));

  logger.info('sync', 'Uploading expense (POST)', { deviceUuid: expense.device_uuid, vendor: expense.vendor });

  return apiClient<ExpenseUploadResponse>('/expenses', {
    method: 'POST',
    body: form,
  });
}

export async function updateExpenseOnServer(expense: LocalExpense): Promise<ExpenseUploadResponse> {
  const form = new FormData();

  if (expense.audio_blob) {
    const audioExt = getExtFromMime(expense.audio_mime_type);
    form.append('audio_file', expense.audio_blob, `audio.${audioExt}`);
  }

  if (expense.image_blob) {
    form.append('image_file', expense.image_blob, 'image.jpg');
  }

  form.append('metadata', JSON.stringify({
    device_uuid: expense.device_uuid,
    employee_id: expense.employee_id,
    amount: expense.amount,
    currency: expense.currency || 'EGP',
    vendor: expense.vendor,
    category: expense.category,
    project: expense.project,
    notes: expense.notes,
    raw_transcription: expense.raw_transcription,
    latitude: expense.latitude,
    longitude: expense.longitude,
    location_accuracy: expense.location_accuracy,
    location_captured_at: expense.location_captured_at ? expense.location_captured_at.toISOString() : null,
    created_at: expense.created_at.toISOString(),
  }));

  return apiClient<ExpenseUploadResponse>(`/expenses/${expense.device_uuid}`, {
    method: 'PUT',
    body: form,
  });
}

export async function batchCorrections(): Promise<void> {
  const corrections = await db.corrections
    .where('is_synced')
    .equals(0)
    .toArray();
  
  if (corrections.length === 0) return;
  
  const items = corrections.map(c => ({
    expense_device_uuid: c.expense_device_uuid,
    field_name: c.field_name,
    ai_value: c.original_value,
    human_value: c.corrected_value,
    created_at: c.created_at.toISOString(),
    employee_id: 0,
  }));
  
  await apiClient('/corrections/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ corrections: items }),
  });
  
  const ids = corrections.map(c => c.id!);
  await db.corrections.where('id').anyOf(ids).modify({ is_synced: 1 });
}

export async function syncGlossary(): Promise<void> {
  const entries = await db.entityGlossary.toArray();
  
  if (entries.length === 0) return;
  
  const items = entries.map(e => ({
    field_name: e.field_name,
    canonical_value: e.canonical_value,
    aliases: e.aliases,
    usage_count: e.usage_count,
    last_used_at: e.last_used_at ? e.last_used_at.toISOString() : new Date().toISOString(),
  }));
  
  await apiClient('/glossary/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries: items }),
  });
}

function getExtFromMime(mimeType: string | null): string {
  if (!mimeType) return 'webm';
  
  const extMap: Record<string, string> = {
    'audio/webm': 'webm',
    'audio/mp4': 'mp4',
    'audio/ogg': 'ogg',
  };
  
  return extMap[mimeType] || 'webm';
}
