import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createStatsService } from '@/lib/services/stats-service';
import { StatsClient } from '@/components/features/stats/StatsClient';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const { id: userId } = await requirePageUser();
  const overview = await createStatsService(getPrisma(), userId).getOverview(
    '30d'
  );

  return <StatsClient initialOverview={overview} />;
}
