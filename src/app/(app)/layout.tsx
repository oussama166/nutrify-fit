import * as React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageUser } from '@/lib/auth/current-user';

export const dynamic = 'force-dynamic';

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser();
  return <AppShell user={user}>{children}</AppShell>;
}
