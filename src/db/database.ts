import { Dexie, type EntityTable } from 'dexie';
import type { LocalExpense, LocalCorrection, LocalGlossaryEntry } from './types';

class PillarsVoiceOps extends Dexie {
  expenses!: EntityTable<LocalExpense, 'device_uuid'>;
  corrections!: EntityTable<LocalCorrection, 'id'>;
  entityGlossary!: EntityTable<LocalGlossaryEntry, 'id'>;

  constructor() {
    super('PillarsVoiceOps');
    this.version(2).stores({
      expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
      corrections: 'id, expense_device_uuid, field_name, is_synced',
      entityGlossary: 'id, field_name, canonical_value, usage_count',
    });
    this.version(3).stores({
      expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
      corrections: '++id, expense_device_uuid, field_name, is_synced',
      entityGlossary: '++id, field_name, canonical_value, usage_count',
    });
    this.version(4).stores({
      expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
      corrections: '++id, expense_device_uuid, field_name, is_synced',
      entityGlossary: '++id, field_name, canonical_value, usage_count',
    }).upgrade(tx => {
      return tx.table('expenses').toCollection().modify(expense => {
        if (!('paid_with_personal_funds' in expense)) {
          expense.paid_with_personal_funds = false;
        }
      });
    });
    this.version(5).stores({
      expenses: 'device_uuid, employee_id, status, synced_at, created_at, backoff_until',
      corrections: '++id, expense_device_uuid, field_name, is_synced',
      entityGlossary: '++id, field_name, canonical_value, usage_count',
    }).upgrade(tx => {
      return tx.table('expenses').toCollection().modify(expense => {
        if (!('latitude' in expense)) expense.latitude = null;
        if (!('longitude' in expense)) expense.longitude = null;
        if (!('location_accuracy' in expense)) expense.location_accuracy = null;
        if (!('location_captured_at' in expense)) expense.location_captured_at = null;
      });
    });
  }
}

export const db = new PillarsVoiceOps();
