'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { cn } from '@/lib/cn';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Passer en thème clair' : 'Passer en thème sombre'}
      aria-pressed={isDark}
      data-testid="theme-toggle"
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-card text-muted',
        'hover:bg-surface-low hover:text-body transition-colors cursor-pointer',
        className
      )}
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px] text-tertiary-accent" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
