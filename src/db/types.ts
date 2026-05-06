export type ExpenseStatus = 'draft' | 'pending_sync' | 'synced' | 'error' | 'permanently_failed';

export interface AIExtractionSnapshot {
  amount: number | null;
  vendor: string | null;
  description: string | null;
  category: string | null;
  project: string | null;
  notes: string | null;
  paid_with_personal_funds: boolean;
}

export interface ExtractedExpense {
  amount: number | null;
  currency: string | null;
  vendor: string | null;
  category: string | null;
  expense_date: string | null;
  description: string | null;
}

export interface LocalExpense {
  device_uuid: string;
  employee_id: number;
  amount: number | null;
  currency: string | null;
  vendor: string | null;
  category: string | null;
  description: string | null;
  expense_date: string | null;
  project: string | null;
  notes: string | null;
  paid_with_personal_funds: boolean;
  audio_blob: Blob | null;
  audio_mime_type: string | null;
  image_blob: Blob | null;
  extracted_data: ExtractedExpense | null;
  ai_extraction: AIExtractionSnapshot | null;
  raw_transcription: string | null;
  status: ExpenseStatus;
  synced_at: Date | null;
  created_at: Date;
  updated_at: Date;
  retry_count: number;
  backoff_until: Date | null;
  last_failed_at: Date | null;
  failure_reason: string | null;
  latitude: number | null;
  longitude: number | null;
  location_accuracy: number | null;
  location_captured_at: Date | null;
}

export interface LocalCorrection {
  id?: number;
  expense_device_uuid: string;
  field_name: string;
  original_value: string;
  corrected_value: string;
  is_synced: 0 | 1;
  created_at: Date;
}

export interface LocalGlossaryEntry {
  id?: number;
  field_name: string;
  canonical_value: string;
  aliases: string[];
  usage_count: number;
  last_used_at: Date | null;
  created_at: Date;
}

export interface CreateExpenseInput {
  amount?: number | null;
  currency?: string | null;
  vendor?: string | null;
  category?: string | null;
  description?: string | null;
  expense_date?: string | null;
  paid_with_personal_funds?: boolean;
  audio_blob?: Blob | null;
  audio_mime_type?: string | null;
  image_blob?: Blob | null;
  extracted_data?: ExtractedExpense | null;
}

export interface UpdateExpenseInput {
  amount?: number | null;
  currency?: string | null;
  vendor?: string | null;
  category?: string | null;
  description?: string | null;
  expense_date?: string | null;
  paid_with_personal_funds?: boolean;
  audio_blob?: Blob | null;
  audio_mime_type?: string | null;
  image_blob?: Blob | null;
  extracted_data?: ExtractedExpense | null;
  ai_extraction?: AIExtractionSnapshot | null;
  raw_transcription?: string | null;
}

export interface CreateCorrectionInput {
  expense_device_uuid: string;
  field_name: string;
  original_value: string;
  corrected_value: string;
}

export interface CreateGlossaryInput {
  field_name: string;
  canonical_value: string;
  aliases?: string[];
}

export interface UpdateGlossaryInput {
  canonical_value?: string;
  aliases?: string[];
}

export class InvalidStatusTransition extends Error {
  constructor(from: ExpenseStatus, to: ExpenseStatus) {
    super(`Invalid status transition: ${from} → ${to}`);
    this.name = 'InvalidStatusTransition';
  }
}

export class ExpenseNotFound extends Error {
  constructor(uuid: string) {
    super(`Expense not found: ${uuid}`);
    this.name = 'ExpenseNotFound';
  }
}

export class QuotaExceeded extends Error {
  constructor() {
    super('Browser storage quota exceeded');
    this.name = 'QuotaExceeded';
  }
}
