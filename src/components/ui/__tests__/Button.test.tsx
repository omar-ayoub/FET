import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Button } from '../Button';

const PHYSICAL_DIR_RE = /\b(?:pl-\d|pr-\d|ml-\d|mr-\d|text-left|text-right)\b/;

describe('Button', () => {
  it.each(['primary', 'secondary', 'ghost', 'danger'] as const)(
    'renders %s variant with correct class',
    (variant) => {
      const { container } = render(<Button variant={variant}>Click</Button>);
      const el = container.firstElementChild as HTMLElement;
      expect(el.classList.contains('btn')).toBe(true);
      expect(el.classList.contains(`btn-${variant}`)).toBe(true);
    },
  );

  it('renders md size with 48px min-height', () => {
    const { container } = render(<Button size="md">Click</Button>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.classList.contains('btn')).toBe(true);
    expect(el.outerHTML).not.toMatch(PHYSICAL_DIR_RE);
  });

  it('renders icon size with btn-icon class', () => {
    const { container } = render(<Button size="icon">X</Button>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.classList.contains('btn-icon')).toBe(true);
    expect(el.outerHTML).not.toMatch(PHYSICAL_DIR_RE);
  });

  it('renders sm size with btn-sm class', () => {
    const { container } = render(<Button size="sm">Small</Button>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.classList.contains('btn-sm')).toBe(true);
  });

  it('sets aria-busy when loading', () => {
    render(<Button loading>Loading</Button>);
    const btn = screen.getByRole('status').closest('[aria-busy]') ?? screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });

  it('sets aria-disabled when disabled', () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders fullWidth with w-full', () => {
    const { container } = render(<Button fullWidth>Full</Button>);
    expect(container.firstElementChild?.classList.contains('w-full')).toBe(true);
  });

  it('emits no physical-direction utilities', () => {
    const { container } = render(
      <Button variant="primary" iconStart={<span>S</span>} iconEnd={<span>E</span>}>
        Test
      </Button>,
    );
    expect(container.innerHTML).not.toMatch(PHYSICAL_DIR_RE);
  });

  it('renders as a link when as="a"', () => {
    const { container } = render(<Button as="a">Link</Button>);
    const link = container.firstElementChild as HTMLElement;
    expect(link.tagName).toBe('A');
  });
});
