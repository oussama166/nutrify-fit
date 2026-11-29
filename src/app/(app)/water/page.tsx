import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWaterService } from '@/lib/services/water-service';
import { WaterClient } from '@/components/features/water/WaterClient';

export const dynamic = 'force-dynamic';

interface WaterPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function WaterPage({ searchParams }: WaterPageProps) {
  const { date } = await searchParams;
  const { id: userId } = await requirePageUser();
  const overview = await createWaterService(getPrisma(), userId).getOverview(
    date,
    7
  );

  return <WaterClient key={overview.dayDate} initialOverview={overview} />;
}
