import * as React from 'react';
import { cn } from '@/lib/cn';

export type ProgressVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';

export interface ProgressProps {
  value: number;
  max?: number;
  label?: string;
  variant?: ProgressVariant;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const fillClasses: Record<ProgressVariant, string> = {
  primary: 'bg-primary-accent',
  secondary: 'bg-secondary-accent',
  tertiary: 'bg-tertiary-accent',
  danger: 'bg-danger',
};

const heightClasses = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-3',
};

export function Progress({
  value,
  max = 100,
  label,
  variant = 'primary',
  size = 'md',
  className,
}: ProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        'w-full overflow-hidden rounded-full bg-surface-high',
        heightClasses[size],
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-500 ease-out',
          fillClasses[variant]
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
