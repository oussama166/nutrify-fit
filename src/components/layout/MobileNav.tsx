'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from './navigation';
import { cn } from '@/lib/cn';

export function MobileNav() {
  const pathname = usePathname();
  const mobileItems = NAV_ITEMS.filter((item) => item.showInMobileBar);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Navigation principale mobile"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line bg-surface-card/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto flex h-[68px] max-w-md items-center justify-between px-1">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-1 flex-col items-center justify-center min-h-[44px] py-1.5 rounded-xl transition-colors',
                active ? 'text-primary font-bold' : 'text-muted hover:text-body font-medium'
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" aria-hidden="true" />
              <span className="text-[11px] leading-tight tracking-tight">
                {item.mobileLabel ?? item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
