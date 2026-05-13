import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BottomNav } from '../BottomNav';

const ITEMS = [
  { key: 'home', to: '/', label: 'Home', icon: <span>H</span> },
  { key: 'record', to: '/record', label: 'Record', icon: <span>R</span> },
  { key: 'settings', to: '/settings', label: 'Settings', icon: <span>S</span> },
];

describe('BottomNav', () => {
  it('renders a nav landmark', () => {
    render(<BottomNav items={ITEMS} activeKey="home" />);
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  it('renders all tab labels', () => {
    render(<BottomNav items={ITEMS} activeKey="home" />);
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('Record')).toBeTruthy();
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  it('sets aria-current="page" on active tab', () => {
    render(<BottomNav items={ITEMS} activeKey="record" />);
    const activeBtn = screen.getByText('Record').closest('button');
    expect(activeBtn).toHaveAttribute('aria-current', 'page');
  });

  it('does not set aria-current on inactive tabs', () => {
    render(<BottomNav items={ITEMS} activeKey="home" />);
    const inactiveBtn = screen.getByText('Record').closest('button');
    expect(inactiveBtn).not.toHaveAttribute('aria-current');
  });

  it('renders 3 tab buttons', () => {
    render(<BottomNav items={ITEMS} activeKey="home" />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
