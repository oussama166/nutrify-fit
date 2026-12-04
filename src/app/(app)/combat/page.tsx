import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { CombatDashboardClient } from '@/components/features/combat/CombatDashboardClient';

export const dynamic = 'force-dynamic';

export default async function CombatPage() {
  const { id: userId } = await requirePageUser();
  const overview = await createCombatService(getPrisma(), userId).getOverview({
    period: '30d',
  });

  return <CombatDashboardClient initialOverview={overview} />;
}
