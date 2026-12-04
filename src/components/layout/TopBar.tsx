'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronRight,
  Leaf,
  Plus,
  Settings,
  User,
} from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/Button';

export interface TopBarProps {
  onQuickLog?: () => void;
}

export function TopBar({ onQuickLog }: TopBarProps) {
  const pathname = usePathname();
  const currentNav =
    NAV_ITEMS.find((item) =>
      item.href === '/'
        ? pathname === '/'
        : pathname.startsWith(item.href) ||
          (item.href === '/challenges' && pathname.startsWith('/journeys'))
    ) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-line-subtle bg-surface/85 backdrop-blur-xl">
      {/* Desktop TopBar */}
      <div className="hidden lg:flex h-full items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-3 min-w-0">
          <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-sm">
            <span className="font-semibold text-body">NutriFit</span>
            <ChevronRight className="h-4 w-4 text-subtle" aria-hidden="true" />
            <span className="text-muted font-medium truncate">
              {currentNav.label}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />

          {onQuickLog ? (
            <Button size="sm" onClick={onQuickLog}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Enregistrer</span>
            </Button>
          ) : (
            <Link
              href="/meals"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary shadow-subtle hover:bg-primary-hover transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Enregistrer</span>
            </Link>
          )}

          <Link
            href="/settings"
            aria-label="Profil et paramètres"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-on-primary hover:bg-primary-hover transition-colors"
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Mobile TopBar */}
      <div className="flex lg:hidden h-full items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-subtle">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary leading-tight">
              NutriFit
            </span>
            <span className="text-base font-bold text-body truncate leading-tight">
              {currentNav.mobileLabel ?? currentNav.label}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Paramètres du profil"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-card text-muted hover:text-body transition-colors"
          >
            <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
