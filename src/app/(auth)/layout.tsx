import * as React from 'react';
import Link from 'next/link';
import { Leaf } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-surface text-body flex flex-col">
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-line-subtle bg-surface-card/80 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-body">
            NutriFit
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
