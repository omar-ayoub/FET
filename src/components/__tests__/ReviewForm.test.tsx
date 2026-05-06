import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ReviewForm } from '../ReviewForm';
import type { LocalExpense } from '../../db/types';

const mockExpense: LocalExpense = {
  device_uuid: 'test-uuid-123',
  employee_id: 1,
  amount: 150.00,
  currency: 'EGP',
  vendor: 'Carrefour',
  category: 'food_beverage',
  description: null,
  expense_date: null,
  project: null,
  notes: null,
  audio_blob: null,
  audio_mime_type: null,
  image_blob: null,
  extracted_data: null,
  ai_extraction: {
    amount: 150.00,
    vendor: 'Carrefour',
    category: 'food_beverage',
    project: null,
    notes: null,
  },
  raw_transcription: 'paid 150 EGP at Carrefour for team lunch',
  status: 'draft',
  synced_at: null,
  created_at: new Date(),
  updated_at: new Date(),
  retry_count: 0,
  backoff_until: null,
  last_failed_at: null,
  failure_reason: null,
};

const mockOnConfirmed = vi.fn();
const mockOnCancel = vi.fn();

describe('ReviewForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pre-fills form fields from ai_extraction', () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const amountInput = screen.getByLabelText(/amount/i) as HTMLInputElement;
    expect(amountInput.value).toBe('150');

    const vendorInput = screen.getByLabelText(/vendor/i) as HTMLInputElement;
    expect(vendorInput.value).toBe('Carrefour');

    const categorySelect = screen.getByLabelText(/category/i) as HTMLSelectElement;
    expect(categorySelect.value).toBe('food_beverage');
  });

  it('displays raw transcription', () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('paid 150 EGP at Carrefour for team lunch')).toBeInTheDocument();
  });

  it('shows no transcription message when raw_transcription is null', () => {
    const expenseWithoutTranscription = { ...mockExpense, raw_transcription: null };

    render(
      <ReviewForm
        expense={expenseWithoutTranscription}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText(/no transcription/i)).toBeInTheDocument();
  });

  it('disables confirm button when amount or vendor is empty', () => {
    const expenseWithEmptyFields = {
      ...mockExpense,
      ai_extraction: { ...mockExpense.ai_extraction!, amount: null, vendor: null },
    };

    render(
      <ReviewForm
        expense={expenseWithEmptyFields}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const confirmButton = screen.getByRole('button', { name: /confirm/i });
    expect(confirmButton).toBeDisabled();
    expect(confirmButton).toHaveAttribute('aria-disabled', 'true');
  });

  it('enables confirm button when amount and vendor are filled', () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const confirmButton = screen.getByRole('button', { name: /confirm/i });
    expect(confirmButton).not.toBeDisabled();
    expect(confirmButton).not.toHaveAttribute('aria-disabled');
  });

  it('calls onConfirmed when confirm button is clicked', async () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const confirmButton = screen.getByRole('button', { name: /confirm/i });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockOnConfirmed).toHaveBeenCalledWith('test-uuid-123');
    });
  });

  it('calls onCancel when cancel button is clicked', () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelButton);

    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('shows category other input when Other is selected', async () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const categorySelect = screen.getByLabelText(/category/i) as HTMLSelectElement;
    fireEvent.change(categorySelect, { target: { value: 'other' } });

    await waitFor(() => {
      expect(screen.getByLabelText(/other category/i)).toBeInTheDocument();
    });
  });

  it('hides category other input when Other is not selected', () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.queryByLabelText(/other category/i)).not.toBeInTheDocument();
  });

  it('shows autocomplete suggestions when typing in vendor field', async () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const vendorInput = screen.getByLabelText(/vendor/i) as HTMLInputElement;
    fireEvent.change(vendorInput, { target: { value: 'Caf' } });

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });
  });

  it('fills vendor field when suggestion is selected', async () => {
    render(
      <ReviewForm
        expense={mockExpense}
        onConfirmed={mockOnConfirmed}
        onCancel={mockOnCancel}
      />
    );

    const vendorInput = screen.getByLabelText(/vendor/i) as HTMLInputElement;
    fireEvent.change(vendorInput, { target: { value: 'Caf' } });

    await waitFor(() => {
      const suggestions = screen.getAllByRole('option');
      if (suggestions.length > 0) {
        fireEvent.click(suggestions[0]);
        expect(vendorInput.value).not.toBe('Caf');
      }
    });
  });
});
