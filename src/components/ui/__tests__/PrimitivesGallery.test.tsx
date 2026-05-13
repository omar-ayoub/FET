import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Button } from '../Button';
import { Card } from '../Card';
import { Field } from '../Field';
import { Chip } from '../Chip';
import { Badge } from '../Badge';
import { SectionHeader } from '../SectionHeader';
import { AppHeader } from '../AppHeader';
import { BottomNav } from '../BottomNav';

describe('PrimitivesGallery', () => {
  it('renders a visual gallery of all primitives', () => {
    const { container } = render(
      <div data-testid="gallery">
        <div data-testid="buttons">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button size="icon">X</Button>
        </div>

        <div data-testid="cards">
          <Card>Default Card</Card>
          <Card accent="food">Food Card</Card>
          <Card size="sm">Small Card</Card>
          <Card size="lg">Large Card</Card>
        </div>

        <div data-testid="field">
          <Field id="gallery-field" label="Amount" helper="Enter amount" prefix="EGP" />
        </div>

        <div data-testid="chips">
          <Chip variant="status" tone="synced">Synced</Chip>
          <Chip variant="category" tone="food">Food</Chip>
          <Chip variant="solid">Critical</Chip>
          <Chip variant="outline">Other</Chip>
        </div>

        <div data-testid="badges">
          <Badge variant="solid">Active</Badge>
          <Badge variant="outline">Pending</Badge>
        </div>

        <SectionHeader title="Section" kicker="Group" description="A section" />

        <AppHeader title="Page" back />

        <BottomNav
          items={[
            { key: 'home', to: '/', label: 'Home', icon: <span>H</span> },
            { key: 'record', to: '/record', label: 'Record', icon: <span>R</span> },
          ]}
          activeKey="home"
        />
      </div>,
    );

    expect(container.querySelector('[data-testid="gallery"]')).toBeTruthy();
    expect(screen.getByText('Primary')).toBeTruthy();
    expect(screen.getByText('Default Card')).toBeTruthy();
    expect(screen.getByText('Synced')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Section')).toBeTruthy();
    expect(screen.getByText('Page')).toBeTruthy();
    expect(screen.getByText('Home')).toBeTruthy();
  });
});
