import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createGoalsService } from '@/lib/services/goals-service';
import { GoalsClient } from '@/components/features/goals/GoalsClient';

export const dynamic = 'force-dynamic';

export default async function GoalsPage() {
  const { id: userId } = await requirePageUser();
  const goals = await createGoalsService(getPrisma(), userId).getGoals();

  return <GoalsClient initialGoals={goals} />;
}
