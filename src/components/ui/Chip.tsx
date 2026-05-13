import { forwardRef, type ReactNode, type ElementType } from 'react';
import clsx from 'clsx';
import type { CategoryKey, StatusKey } from './Card';

type ChipVariant = 'status' | 'category' | 'solid' | 'outline';
type ChipTone = CategoryKey | StatusKey | 'ember' | 'tertiary' | 'error';
type ChipSize = 'sm' | 'md';

const TONE_COLORS: Record<string, string> = {
  food: 'var(--color-cat-food)',
  transport: 'var(--color-cat-transport)',
  supplies: 'var(--color-cat-supplies)',
  venue: 'var(--color-cat-venue)',
  equipment: 'var(--color-cat-equipment)',
  printing: 'var(--color-cat-printing)',
  staff: 'var(--color-cat-staff)',
  other: 'var(--color-cat-other)',
  draft: 'var(--color-outline-variant)',
  pending_sync: 'var(--color-secondary)',
  synced: 'var(--color-tertiary)',
  error: 'var(--color-error)',
  permanently_failed: 'var(--color-error)',
  ember: 'var(--color-ember)',
  tertiary: 'var(--color-tertiary)',
};

export interface ChipProps {
  variant?: ChipVariant;
  tone?: ChipTone;
  size?: ChipSize;
  iconStart?: ReactNode;
  as?: ElementType;
  pressed?: boolean;
  className?: string;
  children?: ReactNode;
}

export const Chip = forwardRef<HTMLElement, ChipProps>(function Chip(
  {
    variant = 'status',
    tone,
    size = 'sm',
    iconStart,
    as: Comp = 'span',
    pressed,
    className,
    children,
    ...rest
  },
  ref,
) {
  return (
    <Comp
      ref={ref as never}
      className={clsx(
        'chip',
        `chip-${variant}`,
        `chip-${size}`,
        pressed && 'chip-pressed',
        className,
      )}
      style={
        tone && variant !== 'solid' && variant !== 'outline'
          ? { '--tone': TONE_COLORS[tone] } as React.CSSProperties
          : undefined
      }
      aria-pressed={Comp === 'button' ? pressed : undefined}
      {...rest}
    >
      {iconStart}
      {children}
    </Comp>
  );
});
