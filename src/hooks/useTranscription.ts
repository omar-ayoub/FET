import { useState, useCallback } from 'react';
import { processAudio } from '../services/aiService';
import { updateExpense } from '../db/expenses';
import { logger } from '../services/logger';
import type { AIExtractionSnapshot } from '../db/types';

const CATEGORY_MAP: Record<string, string> = {
  'Food & Beverage': 'food_beverage',
  'Transport': 'transport',
  'Supplies': 'supplies',
  'Venue': 'venue',
  'Equipment': 'equipment',
  'Printing': 'printing',
  'Staff': 'staff',
  'Other': 'other',
};

function mapCategory(backendCategory: string): string {
  return CATEGORY_MAP[backendCategory] || backendCategory.toLowerCase().replace(/\s+/g, '_');
}

interface UseTranscriptionReturn {
  isProcessing: boolean;
  transcription: string | null;
  error: string | null;
  triggerProcessing: (audioBlob: Blob, mimeType: string, expenseUuid: string) => Promise<void>;
  reset: () => void;
}

export function useTranscription(): UseTranscriptionReturn {
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcription, setTranscription] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const triggerProcessing = useCallback(async (audioBlob: Blob, mimeType: string, expenseUuid: string) => {
    setIsProcessing(true);
    setError(null);
    logger.info('transcription', 'Starting transcription pipeline', {
      expenseUuid,
      mimeType,
      blobSize: audioBlob.size,
    });

    try {
      const result = await processAudio(audioBlob, mimeType);
      setTranscription(result.transcription);

      let aiExtraction: AIExtractionSnapshot | null = null;
      if (result.expense) {
        aiExtraction = {
          amount: result.expense.amount,
          vendor: result.expense.vendor,
          description: result.expense.description ?? null,
          category: mapCategory(result.expense.category),
          project: result.expense.project,
          notes: result.expense.notes,
          paid_with_personal_funds: result.expense.paid_with_personal_funds ?? false,
        };
      }

      await updateExpense(expenseUuid, {
        raw_transcription: result.transcription,
        ai_extraction: aiExtraction,
        // Pre-fill paid_with_personal_funds from AI detection so ReviewForm shows it immediately
        ...(aiExtraction?.paid_with_personal_funds ? { paid_with_personal_funds: true } : {}),
      });
      logger.info('transcription', 'Expense updated with AI data', {
        expenseUuid,
        hasExtraction: !!aiExtraction,
        transcriptionPreview: result.transcription.slice(0, 80),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      logger.error('transcription', 'Transcription pipeline failed', { error: message, expenseUuid });
      setError(message);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const reset = useCallback(() => {
    setIsProcessing(false);
    setTranscription(null);
    setError(null);
  }, []);

  return { isProcessing, transcription, error, triggerProcessing, reset };
}
