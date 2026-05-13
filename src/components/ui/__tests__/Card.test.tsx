import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Card } from '../Card';

const PHYSICAL_DIR_RE = /\b(?:border-l-4|border-r-4)\b/;

describe('Card', () => {
  it('renders with card class', () => {
    const { container } = render(<Card>Content</Card>);
    expect(container.firstElementChild?.classList.contains('card')).toBe(true);
  });

  it('renders accent bar with card-accent class', () => {
    const { container } = render(<Card accent="food">Content</Card>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.classList.contains('card-accent')).toBe(true);
    expect(el.outerHTML).not.toMatch(PHYSICAL_DIR_RE);
  });

  it('renders sm size with card-sm class', () => {
    const { container } = render(<Card size="sm">Content</Card>);
    expect(container.firstElementChild?.classList.contains('card-sm')).toBe(true);
  });

  it('renders lg size with card-lg class', () => {
    const { container } = render(<Card size="lg">Content</Card>);
    expect(container.firstElementChild?.classList.contains('card-lg')).toBe(true);
  });

  it('adds card-interactive when as="button"', () => {
    const { container } = render(<Card as="button">Click</Card>);
    expect(container.firstElementChild?.classList.contains('card-interactive')).toBe(true);
  });

  it('does not add card-interactive for div by default', () => {
    const { container } = render(<Card>Content</Card>);
    expect(container.firstElementChild?.classList.contains('card-interactive')).toBe(false);
  });

  it('emits no border-l-4 or border-r-4', () => {
    const { container } = render(<Card accent="food">Content</Card>);
    expect(container.innerHTML).not.toMatch(PHYSICAL_DIR_RE);
  });

  it('renders different surface backgrounds', () => {
    const { container: c1 } = render(<Card surface="low">Low</Card>);
    expect(c1.firstElementChild?.classList.contains('bg-surface-container-low')).toBe(true);

    const { container: c2 } = render(<Card surface="high">High</Card>);
    expect(c2.firstElementChild?.classList.contains('bg-surface-container-high')).toBe(true);
  });
});
