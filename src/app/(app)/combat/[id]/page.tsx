import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { CombatSessionDetailClient } from '@/components/features/combat/CombatSessionDetailClient';

export const dynamic = 'force-dynamic';

export default async function CombatSessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id: userId }, { id }] = await Promise.all([
    requirePageUser(),
    params,
  ]);

  const session = await createCombatService(getPrisma(), userId).getSession(id);
  if (!session) {
    notFound();
  }

  return <CombatSessionDetailClient initialSession={session} />;
}
