import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWorkoutService } from '@/lib/services/workout-service';
import { WorkoutsClient } from '@/components/features/workouts/WorkoutsClient';

export const dynamic = 'force-dynamic';

export default async function WorkoutsPage() {
  const { id: userId } = await requirePageUser();
  const overview = await createWorkoutService(getPrisma(), userId).getOverview();

  return <WorkoutsClient initialOverview={overview} />;
}
