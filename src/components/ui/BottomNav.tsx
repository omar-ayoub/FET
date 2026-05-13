import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface BottomNavItem {
  key: string;
  to: string;
  label: string;
  icon: ReactNode;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  activeKey?: string;
  onSelect?: (key: string) => void;
  className?: string;
}

export function BottomNav({
  items,
  activeKey,
  onSelect,
  className,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className={clsx(
        'fixed inset-x-0 bottom-0 z-30 flex items-stretch bg-surface-container border-t border-outline-variant',
        'h-16 pb-[env(safe-area-inset-bottom)]',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect?.(item.key)}
            aria-current={isActive ? 'page' : undefined}
            className={clsx(
              'flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[48px]',
              'transition-colors duration-[var(--motion-duration)]',
              isActive
                ? 'text-ember border-t-2 border-ember'
                : 'text-on-surface-variant border-t-2 border-transparent',
            )}
          >
            <span className="flex items-center justify-center w-6 h-6">
              {item.icon}
            </span>
            <span className="text-label-md">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
