import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWorkoutService } from '@/lib/services/workout-service';
import { ExerciseLibraryClient } from '@/components/features/workouts/ExerciseLibraryClient';

export const dynamic = 'force-dynamic';

export default async function ExercisesLibraryPage() {
  const { id: userId } = await requirePageUser();
  const exercises = await createWorkoutService(
    getPrisma(),
    userId
  ).listExercises();

  return <ExerciseLibraryClient initialExercises={exercises} />;
}
