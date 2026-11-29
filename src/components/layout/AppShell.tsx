'use client';

import * as React from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileNav } from './MobileNav';
import type { SafeSessionUser } from '@/lib/auth/current-user';

export interface AppShellProps {
  children: React.ReactNode;
  user?: SafeSessionUser;
}

export function AppShell({ children, user }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-surface text-body">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        Aller au contenu principal
      </a>

      <Sidebar user={user} />

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <TopBar />
        <main
          id="main-content"
          className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-10"
        >
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
