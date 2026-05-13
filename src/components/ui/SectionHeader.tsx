import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface SectionHeaderProps {
  title: ReactNode;
  kicker?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  level?: 1 | 2 | 3;
  align?: 'start' | 'center';
  className?: string;
}

const HEADING_MAP = { 1: 'h1', 2: 'h2', 3: 'h3' } as const;

export function SectionHeader({
  title,
  kicker,
  description,
  actions,
  level = 2,
  align = 'start',
  className,
}: SectionHeaderProps) {
  const Tag = HEADING_MAP[level];

  return (
    <div
      className={clsx(
        'flex flex-col gap-1',
        align === 'start' ? 'items-start' : 'items-center',
        className,
      )}
    >
      {kicker && (
        <span className="text-label-md uppercase tracking-wide text-on-surface-variant">
          {kicker}
        </span>
      )}

      <div className="flex w-full items-center justify-between gap-4">
        <Tag className="text-headline-lg-mobile md:text-headline-lg font-display text-on-surface">
          {title}
        </Tag>
        {actions && <div className="flex-shrink-0">{actions}</div>}
      </div>

      {description && (
        <p className="text-body-md text-on-surface-variant">{description}</p>
      )}
    </div>
  );
}
