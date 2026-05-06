import type { ExpenseStatus } from './types';
import { InvalidStatusTransition } from './types';

const VALID_TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  draft: ['pending_sync'],
  pending_sync: ['synced', 'error'],
  synced: ['pending_sync'],
  error: ['pending_sync', 'permanently_failed'],
  permanently_failed: [],
};

export function isValidTransition(from: ExpenseStatus, to: ExpenseStatus): boolean {
  if (from === to) {
    return false;
  }
  return VALID_TRANSITIONS[from].includes(to);
}

export function assertValidTransition(from: ExpenseStatus, to: ExpenseStatus): void {
  if (!isValidTransition(from, to)) {
    throw new InvalidStatusTransition(from, to);
  }
}
