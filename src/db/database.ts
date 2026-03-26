import { Dexie, type EntityTable } from 'dexie';
import type { LocalExpense, LocalCorrection, LocalGlossaryEntry } from './types';

class PillarsVoiceOps extends Dexie {
  expenses!: EntityTable<LocalExpense, 'device_uuid'>;
  corrections!: EntityTable<LocalCorrection, 'id'>;
  entityGlossary!: EntityTable<LocalGlossaryEntry, 'id'>;

  constructor() {
    super('PillarsVoiceOps');
    this.version(1).stores({
      expenses: 'device_uuid, employee_id, status, synced_at, created_at',
      corrections: 'id, expense_device_uuid, field_name, is_synced',
      entityGlossary: 'id, field_name, canonical_value, usage_count',
    });
  }
}

export const db = new PillarsVoiceOps();
