import { useCallback } from 'react';
import { db } from '../db/database';
import { diffEngine, type ExpenseReviewFormState } from '../utils/diffEngine';
import type { AIExtractionSnapshot } from '../db/types';

async function upsertGlossaryEntry(
  fieldName: string,
  correctedValue: string,
  originalValue: string
): Promise<void> {
  const existing = await db.entityGlossary
    .where('[field_name+canonical_value]')
    .equals([fieldName, correctedValue])
    .first();
  
  if (existing) {
    const aliases = new Set(existing.aliases);
    if (originalValue && !aliases.has(originalValue)) {
      aliases.add(originalValue);
    }
    
    await db.entityGlossary.update(existing.id!, {
      aliases: Array.from(aliases),
      usage_count: existing.usage_count + 1,
      last_used_at: new Date(),
    });
  } else {
    await db.entityGlossary.add({
      field_name: fieldName,
      canonical_value: correctedValue,
      aliases: originalValue ? [originalValue] : [],
      usage_count: 1,
      last_used_at: new Date(),
      created_at: new Date(),
    });
  }
}

export function useDiffEngine() {
  const captureCorrections = useCallback(async (
    ai: AIExtractionSnapshot,
    user: ExpenseReviewFormState,
    uuid: string
  ): Promise<void> => {
    const correctionDrafts = diffEngine(ai, user, uuid);
    
    for (const draft of correctionDrafts) {
      await db.corrections.add({
        expense_device_uuid: draft.expense_device_uuid,
        field_name: draft.field_name,
        original_value: draft.original_value,
        corrected_value: draft.corrected_value,
        created_at: draft.created_at,
        is_synced: 0,
      });
      
      if (draft.field_name === 'vendor' || draft.field_name === 'project') {
        await upsertGlossaryEntry(
          draft.field_name,
          draft.corrected_value,
          draft.original_value
        );
      }
    }
  }, []);
  
  return { captureCorrections };
}
