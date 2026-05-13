import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Chip } from '../Chip';

describe('Chip', () => {
  it('renders status variant with chip-status class', () => {
    const { container } = render(<Chip variant="status" tone="draft">Draft</Chip>);
    expect(container.firstElementChild?.classList.contains('chip-status')).toBe(true);
  });

  it('renders category variant with chip-category class', () => {
    const { container } = render(<Chip variant="category" tone="food">Food</Chip>);
    expect(container.firstElementChild?.classList.contains('chip-category')).toBe(true);
  });

  it('renders solid variant with chip-solid class', () => {
    const { container } = render(<Chip variant="solid">Critical</Chip>);
    expect(container.firstElementChild?.classList.contains('chip-solid')).toBe(true);
  });

  it('renders outline variant with chip-outline class', () => {
    const { container } = render(<Chip variant="outline">Other</Chip>);
    expect(container.firstElementChild?.classList.contains('chip-outline')).toBe(true);
  });

  it('renders as button when as="button"', () => {
    render(<Chip as="button" tone="food">Filter</Chip>);
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('sets aria-pressed when as="button" and pressed', () => {
    render(<Chip as="button" pressed>Active</Chip>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  });

  it('adds chip-pressed class when pressed', () => {
    const { container } = render(<Chip pressed>Active</Chip>);
    expect(container.firstElementChild?.classList.contains('chip-pressed')).toBe(true);
  });
});
