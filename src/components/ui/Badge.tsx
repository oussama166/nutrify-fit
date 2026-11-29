import * as React from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'neutral';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const badgeVariantClasses: Record<BadgeVariant, string> = {
  primary: 'bg-primary-container text-primary-on-container',
  secondary: 'bg-secondary-container text-secondary-on-container',
  tertiary: 'bg-tertiary-container text-tertiary-on-container',
  danger: 'bg-danger-container text-danger-on-container',
  neutral: 'bg-surface-high text-muted border border-line-subtle',
};

const dotClasses: Record<BadgeVariant, string> = {
  primary: 'bg-primary-accent',
  secondary: 'bg-secondary-accent',
  tertiary: 'bg-tertiary-accent',
  danger: 'bg-danger',
  neutral: 'bg-subtle',
};

export function Badge({
  className,
  variant = 'primary',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        badgeVariantClasses[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotClasses[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
