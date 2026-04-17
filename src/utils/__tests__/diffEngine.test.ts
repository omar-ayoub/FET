import { describe, it, expect } from 'vitest';
import { diffEngine } from '../diffEngine';
import type { AIExtractionSnapshot } from '../../db/types';

interface ExpenseReviewFormState {
  amount: number;
  vendor: string;
  description: string;
  category: string;
  customCategory: string;
  project: string;
  notes: string;
}

describe('diffEngine', () => {
  const aiSnapshot: AIExtractionSnapshot = {
    amount: 100,
    vendor: 'Café Abc',
    description: null,
    category: 'food_beverage',
    project: 'Project Alpha',
    notes: 'Team lunch',
    paid_with_personal_funds: false,
  };

  it('creates correction for vendor case difference', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café ABC',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    expect(corrections).toHaveLength(1);
    expect(corrections[0].field_name).toBe('vendor');
    expect(corrections[0].original_value).toBe('Café Abc');
    expect(corrections[0].corrected_value).toBe('Café ABC');
  });

  it('does not create correction for amount change < 5%', () => {
    const userState: ExpenseReviewFormState = {
      amount: 104, // 4% change
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const amountCorrection = corrections.find(c => c.field_name === 'amount');
    expect(amountCorrection).toBeUndefined();
  });

  it('creates correction for amount change > 5%', () => {
    const userState: ExpenseReviewFormState = {
      amount: 110, // 10% change
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const amountCorrection = corrections.find(c => c.field_name === 'amount');
    expect(amountCorrection).toBeDefined();
    expect(amountCorrection!.original_value).toBe('100');
    expect(amountCorrection!.corrected_value).toBe('110');
  });

  it('always creates correction when AI amount is null', () => {
    const aiNullAmount: AIExtractionSnapshot = {
      amount: null,
      vendor: 'Café Abc',
      description: null,
      category: 'food_beverage',
      project: null,
      notes: null,
      paid_with_personal_funds: false,
    };

    const userState: ExpenseReviewFormState = {
      amount: 50,
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: '',
      notes: '',
    };

    const corrections = diffEngine(aiNullAmount, userState, 'test-uuid');

    const amountCorrection = corrections.find(c => c.field_name === 'amount');
    expect(amountCorrection).toBeDefined();
    expect(amountCorrection!.original_value).toBe('');
    expect(amountCorrection!.corrected_value).toBe('50');
  });

  it('returns empty array when no fields changed', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    expect(corrections).toHaveLength(0);
  });

  it('creates correction for category change', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café Abc',
      description: '',
      category: 'transport',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const categoryCorrection = corrections.find(c => c.field_name === 'category');
    expect(categoryCorrection).toBeDefined();
    expect(categoryCorrection!.original_value).toBe('food_beverage');
    expect(categoryCorrection!.corrected_value).toBe('transport');
  });

  it('creates correction for "other:" category', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café Abc',
      description: '',
      category: 'other',
      customCategory: 'Custom Category',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const categoryCorrection = corrections.find(c => c.field_name === 'category');
    expect(categoryCorrection).toBeDefined();
    expect(categoryCorrection!.original_value).toBe('food_beverage');
    expect(categoryCorrection!.corrected_value).toBe('other:Custom Category');
  });

  it('creates correction for project change', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Beta',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const projectCorrection = corrections.find(c => c.field_name === 'project');
    expect(projectCorrection).toBeDefined();
    expect(projectCorrection!.original_value).toBe('Project Alpha');
    expect(projectCorrection!.corrected_value).toBe('Project Beta');
  });

  it('creates correction for notes change', () => {
    const userState: ExpenseReviewFormState = {
      amount: 100,
      vendor: 'Café Abc',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Updated notes',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    const notesCorrection = corrections.find(c => c.field_name === 'notes');
    expect(notesCorrection).toBeDefined();
    expect(notesCorrection!.original_value).toBe('Team lunch');
    expect(notesCorrection!.corrected_value).toBe('Updated notes');
  });

  it('creates multiple corrections when multiple fields change', () => {
    const userState: ExpenseReviewFormState = {
      amount: 120, // 20% change > 5%
      vendor: 'Café XYZ',
      description: '',
      category: 'transport',
      customCategory: '',
      project: 'Project Beta',
      notes: 'Updated notes',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    expect(corrections.length).toBeGreaterThan(2);

    const fieldNames = corrections.map(c => c.field_name);
    expect(fieldNames).toContain('vendor');
    expect(fieldNames).toContain('amount');
    expect(fieldNames).toContain('category');
    expect(fieldNames).toContain('project');
    expect(fieldNames).toContain('notes');
  });

  it('creates correction with correct metadata', () => {
    const userState: ExpenseReviewFormState = {
      amount: 110,
      vendor: 'Café ABC',
      description: '',
      category: 'food_beverage',
      customCategory: '',
      project: 'Project Alpha',
      notes: 'Team lunch',
    };

    const corrections = diffEngine(aiSnapshot, userState, 'test-uuid');

    expect(corrections).toHaveLength(2);

    corrections.forEach(correction => {
      expect(correction.expense_device_uuid).toBe('test-uuid');
      expect(correction.created_at).toBeInstanceOf(Date);
      expect(correction.is_synced).toBe(false);
    });
  });
});
