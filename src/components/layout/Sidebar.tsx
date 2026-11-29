'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Leaf, LogOut, Settings, User } from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { cn } from '@/lib/cn';
import type { SafeSessionUser } from '@/lib/auth/current-user';

export interface SidebarProps {
  user?: SafeSessionUser;
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const mainItems = NAV_ITEMS.filter((item) => item.section === 'main');
  const secondaryItems = NAV_ITEMS.filter((item) => item.section === 'secondary');

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <aside
      aria-label="Navigation principale desktop"
      className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 flex-col justify-between border-r border-line bg-surface-card z-40"
    >
      <div className="flex flex-col overflow-y-auto">
        {/* Brand */}
        <Link
          href="/"
          className="h-16 px-5 flex items-center gap-3 border-b border-line-subtle shrink-0"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary shadow-subtle">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-base font-extrabold tracking-tight text-body leading-none">
              NutriFit
            </span>
            <span className="text-xs text-muted mt-0.5 truncate">
              Vitalité &amp; Équilibre
            </span>
          </div>
        </Link>

        {/* Main navigation */}
        <div className="px-3 pt-5">
          <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-subtle">
            Menu principal
          </p>
          <nav className="flex flex-col gap-1">
            {mainItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                    active
                      ? 'bg-surface-high text-primary'
                      : 'text-muted hover:bg-surface-low hover:text-body'
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Secondary navigation */}
        <div className="px-3 pt-6">
          <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-subtle">
            Suivi &amp; Profil
          </p>
          <nav className="flex flex-col gap-1">
            {secondaryItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                    active
                      ? 'bg-surface-high text-primary'
                      : 'text-muted hover:bg-surface-low hover:text-body'
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom user profile card */}
      <div className="p-3 border-t border-line-subtle space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-low px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
              <User className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-body truncate">
                {user?.name ?? 'Utilisateur'}
              </p>
              <p className="text-xs text-muted truncate">
                {user?.email ?? 'Session active'}
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            aria-label="Ouvrir les paramètres du profil"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-high hover:text-body transition-colors"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-muted hover:bg-surface-low hover:text-body transition-colors disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{loggingOut ? 'Déconnexion...' : 'Se déconnecter'}</span>
        </button>
      </div>
    </aside>
  );
}
