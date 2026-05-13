import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Badge } from '../Badge';

describe('Badge', () => {
  it('renders with badge class', () => {
    const { container } = render(<Badge>Test</Badge>);
    expect(container.firstElementChild?.classList.contains('badge')).toBe(true);
  });

  it('renders solid variant with badge-solid', () => {
    const { container } = render(<Badge variant="solid">Hot</Badge>);
    expect(container.firstElementChild?.classList.contains('badge-solid')).toBe(true);
  });

  it('renders outline variant with badge-outline by default', () => {
    const { container } = render(<Badge>Cool</Badge>);
    expect(container.firstElementChild?.classList.contains('badge-outline')).toBe(true);
  });

  it('applies uppercase tracking by default', () => {
    const { container } = render(<Badge>Text</Badge>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.classList.contains('uppercase')).toBe(true);
    expect(el.classList.contains('tracking-wide')).toBe(true);
  });

  it('disables uppercase when uppercase=false', () => {
    const { container } = render(<Badge uppercase={false}>Text</Badge>);
    expect(container.firstElementChild?.classList.contains('uppercase')).toBe(false);
  });
});
