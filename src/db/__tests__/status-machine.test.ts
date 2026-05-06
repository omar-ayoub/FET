import { describe, it, expect } from 'vitest';
import { isValidTransition, assertValidTransition } from '../status-machine';
import { InvalidStatusTransition } from '../types';
import type { ExpenseStatus } from '../types';

describe('Status Machine', () => {
  describe('isValidTransition', () => {
    it('allows draft → pending_sync', () => {
      expect(isValidTransition('draft', 'pending_sync')).toBe(true);
    });

    it('allows pending_sync → synced', () => {
      expect(isValidTransition('pending_sync', 'synced')).toBe(true);
    });

    it('allows pending_sync → error', () => {
      expect(isValidTransition('pending_sync', 'error')).toBe(true);
    });

    it('allows error → pending_sync (retry)', () => {
      expect(isValidTransition('error', 'pending_sync')).toBe(true);
    });

    it('rejects synced → draft', () => {
      expect(isValidTransition('synced', 'draft')).toBe(false);
    });

    it('rejects draft → synced', () => {
      expect(isValidTransition('draft', 'synced')).toBe(false);
    });

    it('rejects draft → error', () => {
      expect(isValidTransition('draft', 'error')).toBe(false);
    });

    it('rejects self-transitions', () => {
      expect(isValidTransition('draft', 'draft')).toBe(false);
      expect(isValidTransition('pending_sync', 'pending_sync')).toBe(false);
      expect(isValidTransition('synced', 'synced')).toBe(false);
      expect(isValidTransition('error', 'error')).toBe(false);
    });

    it('allows synced → pending_sync (edit and re-sync)', () => {
      expect(isValidTransition('synced', 'pending_sync')).toBe(true);
    });

    it('rejects invalid transitions from synced', () => {
      expect(isValidTransition('synced', 'draft')).toBe(false);
      expect(isValidTransition('synced', 'error')).toBe(false);
    });
  });

  describe('assertValidTransition', () => {
    const validTransitions: Array<[ExpenseStatus, ExpenseStatus]> = [
      ['draft', 'pending_sync'],
      ['pending_sync', 'synced'],
      ['pending_sync', 'error'],
      ['error', 'pending_sync'],
      ['synced', 'pending_sync'],
    ];

    it.each(validTransitions)('does not throw for valid transition: %s → %s', (from, to) => {
      expect(() => assertValidTransition(from, to)).not.toThrow();
    });

    it('throws InvalidStatusTransition for invalid transitions', () => {
      expect(() => assertValidTransition('draft', 'synced')).toThrow(InvalidStatusTransition);
      expect(() => assertValidTransition('synced', 'draft')).toThrow(InvalidStatusTransition);
    });

    it('throws InvalidStatusTransition for self-transitions', () => {
      expect(() => assertValidTransition('draft', 'draft')).toThrow(InvalidStatusTransition);
      expect(() => assertValidTransition('synced', 'synced')).toThrow(InvalidStatusTransition);
    });

    it('throws with correct error message', () => {
      try {
        assertValidTransition('draft', 'synced');
        expect(true).toBe(false);
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidStatusTransition);
        expect((error as Error).message).toContain('draft → synced');
      }
    });
  });
});
