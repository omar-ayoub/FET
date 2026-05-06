export { db } from './database';
export type {
  ExpenseStatus,
  ExtractedExpense,
  LocalExpense,
  LocalCorrection,
  LocalGlossaryEntry,
  CreateExpenseInput,
  UpdateExpenseInput,
  CreateCorrectionInput,
  CreateGlossaryInput,
  UpdateGlossaryInput,
} from './types';
export {
  InvalidStatusTransition,
  ExpenseNotFound,
  QuotaExceeded,
} from './types';
export { generateUUID } from './uuid';
export { isValidTransition, assertValidTransition } from './status-machine';
export {
  createExpense,
  getExpense,
  updateExpense,
  deleteExpense,
  transitionStatus,
  getExpensesByStatus,
  getExpensesByEmployee,
  getPendingSyncCount,
  getAllExpenses,
} from './expenses';
export {
  createCorrection,
  getCorrectionsByExpense,
  markCorrectionSynced,
  getUnsyncedCorrections,
} from './corrections';
export {
  createEntry,
  getEntriesByField,
  incrementUsageCount,
  updateEntry,
} from './glossary';
export { purgeOldSyncedExpenses, startAutoPurge } from './purge';
