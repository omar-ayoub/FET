import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export interface PasswordStrengthMeterProps {
  password: string;
}

type StrengthLevel = 'weak' | 'fair' | 'strong';

interface StrengthState {
  score: 0 | 1 | 2 | 3;
  level: StrengthLevel | null;
  labelKey: string;
  fallback: string;
}

const BAR_ON_CLASS: Record<StrengthLevel, string> = {
  weak: 'bg-cat-other',
  fair: 'bg-secondary',
  strong: 'bg-tertiary',
};

const TEXT_CLASS: Record<StrengthLevel, string> = {
  weak: 'text-cat-other',
  fair: 'text-secondary',
  strong: 'text-tertiary',
};

/**
 * 3-bar meter driven by the existing min-length-8 rule plus simple class checks
 * (digit / upper+lower / symbol). No new validation rule — purely a visual hint
 * over what the backend already enforces.
 */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { t } = useTranslation();
  const state = useMemo(() => evaluate(password), [password]);

  const onClass = state.level ? BAR_ON_CLASS[state.level] : 'bg-outline-variant';
  const textClass = state.level ? TEXT_CLASS[state.level] : 'text-on-surface-variant';

  return (
    <div aria-live="polite" className="flex flex-col gap-1">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-1 flex-1 rounded-sm transition-colors ${
              i < state.score ? onClass : 'bg-outline-variant'
            }`}
          />
        ))}
      </div>
      {state.level ? (
        <p className={`text-label-md ${textClass}`}>{t(state.labelKey, state.fallback)}</p>
      ) : null}
    </div>
  );
}

function evaluate(password: string): StrengthState {
  if (!password) {
    return { score: 0, level: null, labelKey: 'auth.strength_empty', fallback: '' };
  }
  let pts = 0;
  if (password.length >= 8) pts++;
  if (/\d/.test(password)) pts++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) pts++;
  if (/[^A-Za-z0-9]/.test(password)) pts++;

  if (pts <= 1) return { score: 1, level: 'weak', labelKey: 'auth.strength_weak', fallback: 'Weak' };
  if (pts === 2) return { score: 2, level: 'fair', labelKey: 'auth.strength_fair', fallback: 'Fair' };
  return { score: 3, level: 'strong', labelKey: 'auth.strength_strong', fallback: 'Strong' };
}
