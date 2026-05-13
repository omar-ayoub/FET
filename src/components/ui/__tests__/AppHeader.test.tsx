import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AppHeader } from '../AppHeader';

describe('AppHeader', () => {
  it('renders a header landmark', () => {
    render(<AppHeader title="Test" />);
    expect(screen.getByRole('banner')).toBeTruthy();
  });

  it('renders title text', () => {
    render(<AppHeader title="My Page" />);
    expect(screen.getByText('My Page')).toBeTruthy();
  });

  it('renders back button with aria-label', () => {
    render(<AppHeader title="Test" back />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('uses custom back label', () => {
    render(<AppHeader title="Test" back={{ label: 'Go back' }} />);
    expect(screen.getByRole('button', { name: 'Go back' })).toBeTruthy();
  });

  it('renders actions slot', () => {
    render(<AppHeader title="Test" actions={<button>Settings</button>} />);
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  });

  it('applies transparent class when transparent=true', () => {
    const { container } = render(<AppHeader title="Test" transparent />);
    const header = container.querySelector('header');
    expect(header?.classList.contains('bg-transparent')).toBe(true);
  });
});
