import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SectionHeader } from '../SectionHeader';

describe('SectionHeader', () => {
  it('renders h2 by default', () => {
    render(<SectionHeader title="Hello" />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('Hello');
  });

  it('renders h1 when level=1', () => {
    render(<SectionHeader title="Title" level={1} />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });

  it('renders h3 when level=3', () => {
    render(<SectionHeader title="Subtitle" level={3} />);
    expect(screen.getByRole('heading', { level: 3 })).toBeTruthy();
  });

  it('renders kicker text', () => {
    render(<SectionHeader title="Title" kicker="Section" />);
    expect(screen.getByText('Section')).toBeTruthy();
  });

  it('renders description text', () => {
    render(<SectionHeader title="Title" description="Details" />);
    expect(screen.getByText('Details')).toBeTruthy();
  });

  it('renders actions slot', () => {
    render(<SectionHeader title="Title" actions={<button>Action</button>} />);
    expect(screen.getByRole('button', { name: 'Action' })).toBeTruthy();
  });
});
