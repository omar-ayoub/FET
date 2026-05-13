import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Field } from '../Field';

describe('Field', () => {
  it('links label to input via htmlFor/id', () => {
    render(<Field id="test-input" label="Amount" />);
    const label = screen.getByText('Amount');
    expect(label).toHaveAttribute('for', 'test-input');
    const input = document.getElementById('test-input');
    expect(input).toBeTruthy();
    expect(input?.tagName).toBe('INPUT');
  });

  it('renders textarea when multiline', () => {
    render(<Field id="notes" label="Notes" multiline />);
    const textarea = document.getElementById('notes');
    expect(textarea?.tagName).toBe('TEXTAREA');
  });

  it('renders select when as="select"', () => {
    render(<Field id="cat" label="Category" as="select" />);
    const select = document.getElementById('cat');
    expect(select?.tagName).toBe('SELECT');
  });

  it('sets aria-invalid on error', () => {
    render(<Field id="e" label="E" error="Required" />);
    const input = document.getElementById('e');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('renders error text with role="alert"', () => {
    render(<Field id="e" label="E" error="Bad value" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Bad value');
  });

  it('renders helper text', () => {
    render(<Field id="h" label="H" helper="Enter a number" />);
    expect(screen.getByText('Enter a number')).toBeTruthy();
  });

  it('renders prefix and suffix adornments', () => {
    render(
      <Field id="p" label="P" prefix="EGP" suffix=".00" />,
    );
    expect(screen.getByText('EGP')).toBeTruthy();
    expect(screen.getByText('.00')).toBeTruthy();
  });

  it('renders required asterisk with aria-hidden', () => {
    render(<Field id="r" label="R" required />);
    const asterisk = screen.getByText('*');
    expect(asterisk).toHaveAttribute('aria-hidden', 'true');
  });
});
