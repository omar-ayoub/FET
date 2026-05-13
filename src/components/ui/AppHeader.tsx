import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface AppHeaderProps {
  title?: ReactNode;
  back?: { to?: string; onClick?: () => void; label?: string } | boolean;
  actions?: ReactNode;
  transparent?: boolean;
  safeAreaTop?: boolean;
  className?: string;
}

export function AppHeader({
  title,
  back,
  actions,
  transparent = false,
  safeAreaTop = true,
  className,
}: AppHeaderProps) {
  const backConfig = back === true ? {} : back || undefined;
  const backLabel = backConfig?.label ?? 'Back';

  return (
    <header
      className={clsx(
        'sticky top-0 z-30 flex items-center gap-3 h-14',
        safeAreaTop && 'pt-[env(safe-area-inset-top)]',
        transparent ? 'bg-transparent' : 'bg-surface-container border-b border-outline-variant',
        className,
      )}
    >
      {backConfig && (
        <button
          type="button"
          onClick={backConfig.onClick}
          aria-label={backLabel}
          className="btn btn-ghost btn-icon text-on-surface flex-shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-5 h-5 rtl:rotate-180"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M17 10a.75.75 0 0 1-.75.75H5.612l4.158 3.96a.75.75 0 0 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.612 9.25H16.25A.75.75 0 0 1 17 10Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      )}

      <div className="flex-1 min-w-0 text-headline-md text-on-surface truncate">
        {title}
      </div>

      {actions && <div className="flex-shrink-0 flex items-center gap-2">{actions}</div>}
    </header>
  );
}
