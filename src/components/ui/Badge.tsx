import type { ReactNode } from 'react';
import clsx from 'clsx';

type BadgeVariant = 'solid' | 'outline';
type BadgeTone = 'neutral' | 'ember' | 'tertiary' | 'error';

export interface BadgeProps {
  variant?: BadgeVariant;
  tone?: BadgeTone;
  uppercase?: boolean;
  as?: 'span';
  className?: string;
  children?: ReactNode;
}

export function Badge({
  variant = 'outline',
  tone: _tone = 'neutral',
  uppercase = true,
  className,
  children,
}: BadgeProps) {
  return (
    <span
      className={clsx(
        'badge',
        variant === 'solid' ? 'badge-solid' : 'badge-outline',
        uppercase && 'uppercase tracking-wide',
        className,
      )}
    >
      {children}
    </span>
  );
}
