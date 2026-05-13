import { forwardRef, type ReactNode, type ElementType } from 'react';
import clsx from 'clsx';
import { Spinner } from '../Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  as?: ElementType;
  loading?: boolean;
  disabled?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  fullWidth?: boolean;
  type?: 'button' | 'submit' | 'reset';
}

export const Button = forwardRef<HTMLElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    as: Comp = 'button',
    loading = false,
    disabled = false,
    iconStart,
    iconEnd,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;

  return (
    <Comp
      ref={ref as never}
      type={Comp === 'button' ? type : undefined}
      className={clsx(
        'btn',
        `btn-${variant}`,
        size !== 'md' && `btn-${size}`,
        fullWidth && 'w-full',
        className,
      )}
      aria-disabled={isDisabled || undefined}
      aria-busy={loading || undefined}
      tabIndex={isDisabled ? -1 : undefined}
      {...rest}
    >
      {loading ? (
        <Spinner size="sm" variant={variant === 'primary' ? 'muted' : 'primary'} />
      ) : (
        <>
          {iconStart}
          {children}
          {iconEnd}
        </>
      )}
    </Comp>
  );
});
