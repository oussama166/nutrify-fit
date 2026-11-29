import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      helperText,
      error,
      leftAdornment,
      rightAdornment,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-semibold text-body"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {leftAdornment && (
            <span className="pointer-events-none absolute left-3.5 text-muted flex items-center">
              {leftAdornment}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              error ? errorId : helperText ? helperId : undefined
            }
            className={cn(
              'w-full h-11 rounded-lg border bg-surface-card text-sm text-body placeholder:text-subtle',
              'px-3.5 py-2.5 transition-all duration-150',
              'focus:outline-none focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/20',
              'disabled:cursor-not-allowed disabled:bg-surface-low disabled:opacity-60',
              error
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-line hover:border-line-strong',
              Boolean(leftAdornment) && 'pl-10',
              Boolean(rightAdornment) && 'pr-10',
              className
            )}
            {...props}
          />

          {rightAdornment && (
            <span className="absolute right-3.5 text-muted flex items-center">
              {rightAdornment}
            </span>
          )}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-danger">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-muted">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
