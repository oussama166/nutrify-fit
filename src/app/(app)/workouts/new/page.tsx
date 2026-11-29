import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWorkoutService } from '@/lib/services/workout-service';
import { createGoalsService } from '@/lib/services/goals-service';
import { getDayDateForInstant } from '@/lib/domain/date';
import { WorkoutBuilderClient } from '@/components/features/workouts/WorkoutBuilderClient';

export const dynamic = 'force-dynamic';

export default async function NewWorkoutPage() {
  const prisma = getPrisma();
  const { id: userId } = await requirePageUser();

  const [exercises, goals] = await Promise.all([
    createWorkoutService(prisma, userId).listExercises(),
    createGoalsService(prisma, userId).getGoals(),
  ]);

  const todayDayDate = getDayDateForInstant(new Date(), goals.timezone);

  return (
    <WorkoutBuilderClient
      exercises={exercises}
      defaultDayDate={todayDayDate}
    />
  );
}
