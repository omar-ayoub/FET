interface SpinnerProps {
  /** Visual size of the spinner */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Color variant */
  variant?: 'primary' | 'muted';
  /** Accessible label (should be translated) */
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SpinnerProps['size']>, string> = {
  xs: 'w-3 h-3 border-2',
  sm: 'w-5 h-5 border-2',
  md: 'w-8 h-8 border-4',
  lg: 'w-12 h-12 border-4',
};

const VARIANT_CLASSES: Record<NonNullable<SpinnerProps['variant']>, string> = {
  primary: 'border-primary-200 dark:border-primary-800 border-t-primary-600 dark:border-t-primary-400',
  muted:   'border-border-default border-t-content-secondary',
};

export function Spinner({ size = 'md', variant = 'primary', label = 'Loading', className = '' }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`rounded-full animate-spin flex-shrink-0 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
    />
  );
}
