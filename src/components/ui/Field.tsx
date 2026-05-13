import { forwardRef, type ReactNode } from 'react';
import clsx from 'clsx';

export interface FieldProps {
  id: string;
  label: ReactNode;
  labelUppercase?: boolean;
  helper?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  multiline?: boolean;
  as?: 'input' | 'select' | 'textarea';
  className?: string;
  children?: ReactNode;
}

type NativeInputProps = React.InputHTMLAttributes<HTMLInputElement> &
  React.TextareaHTMLAttributes<HTMLTextAreaElement> &
  React.SelectHTMLAttributes<HTMLSelectElement>;

export const Field = forwardRef<HTMLElement, FieldProps & NativeInputProps>(
  function Field(
    {
      id,
      label,
      labelUppercase = false,
      helper,
      error,
      required = false,
      prefix,
      suffix,
      multiline = false,
      as,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const helperId = error ? `${id}-error` : helper ? `${id}-helper` : undefined;

    return (
      <div className={clsx('field', className as string | undefined)}>
        <label
          htmlFor={id}
          className={clsx(
            'field-label',
            labelUppercase && 'uppercase tracking-wide',
          )}
        >
          {label}
          {required && (
            <span aria-hidden="true" className="text-error ms-1">*</span>
          )}
        </label>

        <div className={clsx('field-input', error && 'field-error')}>
          {prefix && (
            <span className="flex-shrink-0 text-on-surface-variant">
              {prefix}
            </span>
          )}

          {children ?? (
            multiline ? (
              <textarea
                id={id}
                ref={ref as React.Ref<HTMLTextAreaElement>}
                aria-invalid={error ? true : undefined}
                aria-describedby={helperId}
                {...rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>}
              />
            ) : as === 'select' ? (
              <select
                id={id}
                ref={ref as React.Ref<HTMLSelectElement>}
                aria-invalid={error ? true : undefined}
                aria-describedby={helperId}
                {...rest as React.SelectHTMLAttributes<HTMLSelectElement>}
              />
            ) : (
              <input
                id={id}
                ref={ref as React.Ref<HTMLInputElement>}
                aria-invalid={error ? true : undefined}
                aria-describedby={helperId}
                {...rest as React.InputHTMLAttributes<HTMLInputElement>}
              />
            )
          )}

          {suffix && (
            <span className="flex-shrink-0 text-on-surface-variant">
              {suffix}
            </span>
          )}
        </div>

        {error ? (
          <span id={`${id}-error`} role="alert" className="field-error-text">
            {error}
          </span>
        ) : helper ? (
          <span id={`${id}-helper`} className="field-helper">
            {helper}
          </span>
        ) : null}
      </div>
    );
  },
);
