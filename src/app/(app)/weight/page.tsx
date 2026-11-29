import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWeightService } from '@/lib/services/weight-service';
import { WeightClient } from '@/components/features/weight/WeightClient';

export const dynamic = 'force-dynamic';

export default async function WeightPage() {
  const { id: userId } = await requirePageUser();
  const overview = await createWeightService(getPrisma(), userId).getOverview(
    'all'
  );

  return <WeightClient initialOverview={overview} />;
}
