import type { ReactNode } from 'react';

export interface AuthShellProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  showBrand?: boolean;
}

/**
 * Cairo Dusk auth-surface wrapper. Top ember accent strip + centered card
 * with optional brand header. Used by Login, Forgot, Setup, Reset pages.
 */
export function AuthShell({ title, subtitle, children, showBrand = false }: AuthShellProps) {
  return (
    <div className="relative min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center px-md py-xl">
      <div className="absolute top-0 inset-x-0 h-2 bg-ember" aria-hidden="true" />

      <main className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg overflow-hidden">
        {showBrand ? (
          <header className="bg-primary-container border-b border-outline-variant p-lg flex flex-col items-center text-center">
            <h1 className="font-display text-display text-ember tracking-tight leading-none">
              PILLARS
            </h1>
            <p className="text-headline-md font-display text-primary mt-sm">ركائز</p>
            {subtitle ? (
              <p className="text-body-md text-on-primary-container mt-1">{subtitle}</p>
            ) : null}
          </header>
        ) : (
          <header className="bg-primary-container border-b border-outline-variant px-lg py-md text-center">
            <h1 className="text-headline-md font-display text-on-surface">{title}</h1>
            {subtitle ? (
              <p className="text-body-md text-on-surface-variant mt-1">{subtitle}</p>
            ) : null}
          </header>
        )}

        <div className="p-lg bg-surface-container-low flex flex-col gap-md">{children}</div>
      </main>
    </div>
  );
}
