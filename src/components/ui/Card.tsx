import { forwardRef, type ElementType, type ReactNode } from 'react';
import clsx from 'clsx';

export type CategoryKey =
  | 'food'
  | 'transport'
  | 'supplies'
  | 'venue'
  | 'equipment'
  | 'printing'
  | 'staff'
  | 'other';

export type StatusKey =
  | 'draft'
  | 'pending_sync'
  | 'synced'
  | 'error'
  | 'permanently_failed';

type AccentKey = CategoryKey | StatusKey | 'ember' | 'pistachio';

const ACCENT_COLORS: Record<string, string> = {
  food: 'var(--color-cat-food)',
  transport: 'var(--color-cat-transport)',
  supplies: 'var(--color-cat-supplies)',
  venue: 'var(--color-cat-venue)',
  equipment: 'var(--color-cat-equipment)',
  printing: 'var(--color-cat-printing)',
  staff: 'var(--color-cat-staff)',
  other: 'var(--color-cat-other)',
  ember: 'var(--color-ember)',
  pistachio: 'var(--color-pistachio)',
  draft: 'var(--color-outline-variant)',
  pending_sync: 'var(--color-secondary)',
  synced: 'var(--color-tertiary)',
  error: 'var(--color-error)',
  permanently_failed: 'var(--color-error)',
};

export type CardSize = 'sm' | 'md' | 'lg';
export type CardSurface = 'default' | 'low' | 'high';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps {
  as?: ElementType;
  accent?: AccentKey;
  size?: CardSize;
  interactive?: boolean;
  padding?: CardPadding;
  surface?: CardSurface;
  className?: string;
  children?: ReactNode;
}

const SURFACE_MAP: Record<CardSurface, string> = {
  default: 'bg-surface-container',
  low: 'bg-surface-container-low',
  high: 'bg-surface-container-high',
};

const PADDING_MAP: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-6',
};

export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  {
    as: Comp = 'div',
    accent,
    size = 'md',
    interactive,
    padding = 'md',
    surface = 'default',
    className,
    children,
    ...rest
  },
  ref,
) {
  const isInteractive = interactive ?? (Comp === 'button' || Comp === 'a');

  return (
    <Comp
      ref={ref as never}
      className={clsx(
        'card',
        accent && 'card-accent',
        size === 'sm' && 'card-sm',
        size === 'lg' && 'card-lg',
        isInteractive && 'card-interactive',
        SURFACE_MAP[surface],
        PADDING_MAP[padding],
        className,
      )}
      style={accent ? { '--cat-color': ACCENT_COLORS[accent] } as React.CSSProperties : undefined}
      {...rest}
    >
      {children}
    </Comp>
  );
});
