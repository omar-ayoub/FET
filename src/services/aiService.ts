import { logger } from './logger';

export interface ProcessResponse {
  transcription: string;
  expense: {
    amount: number;
    vendor: string | null;
    description: string | null;
    category: string;
    project: string | null;
    notes: string | null;
    paid_with_personal_funds: boolean;
  } | null;
  extraction_error: string | null;
}

const API_BASE_URL = '/api';

function getExtFromMime(mimeType: string | null): string {
  if (!mimeType) return 'webm';
  const extMap: Record<string, string> = {
    'audio/webm': 'webm',
    'audio/mp4': 'mp4',
    'audio/ogg': 'ogg',
  };
  return extMap[mimeType] || 'webm';
}

export interface ImageExtractionResult {
  amount: number;
  vendor: string | null;
  description: string | null;
  category: string;
  project: string | null;
  notes: string | null;
  paid_with_personal_funds: boolean;
  receipt_html: string;
}

export async function extractFromImage(imageBlob: Blob): Promise<ImageExtractionResult> {
  const token = localStorage.getItem('pillars-auth-token');
  const form = new FormData();
  form.append('file', imageBlob, 'receipt.jpg');

  logger.info('ai', 'Sending image for extraction', {
    sizeBytes: imageBlob.size,
    hasToken: !!token,
  });

  const response = await fetch(`${API_BASE_URL}/ai/extract-image`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
    body: form,
  });

  if (!response.ok) {
    let detail = `Image extraction failed (${response.status})`;
    try {
      const error = await response.json();
      if (error.detail) detail = error.detail;
    } catch {
      // ignore parse errors
    }
    logger.error('ai', 'Image extraction failed', { status: response.status, detail });
    throw new Error(detail);
  }

  const result: ImageExtractionResult = await response.json();
  logger.info('ai', 'Image extraction complete', {
    amount: result.amount,
    vendor: result.vendor,
    category: result.category,
  });
  return result;
}

export async function processAudio(audioBlob: Blob, mimeType: string): Promise<ProcessResponse> {
  const token = localStorage.getItem('pillars-auth-token');
  const form = new FormData();
  const ext = getExtFromMime(mimeType);
  form.append('file', audioBlob, `recording.${ext}`);

  logger.info('ai', 'Sending audio for processing', {
    mimeType,
    extension: ext,
    sizeBytes: audioBlob.size,
    hasToken: !!token,
  });

  const response = await fetch(`${API_BASE_URL}/ai/process`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    },
    body: form,
  });

  if (!response.ok) {
    let detail = `AI processing failed (${response.status})`;
    try {
      const error = await response.json();
      if (error.detail) detail = error.detail;
    } catch {
      // ignore parse errors
    }
    logger.error('ai', 'AI processing failed', { status: response.status, detail });
    throw new Error(detail);
  }

  const result: ProcessResponse = await response.json();
  logger.info('ai', 'AI processing complete', {
    transcriptionLength: result.transcription?.length ?? 0,
    hasExpense: !!result.expense,
    extractionError: result.extraction_error,
  });
  return result;
}
