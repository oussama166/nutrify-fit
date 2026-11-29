import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createWorkoutService } from '@/lib/services/workout-service';
import { WorkoutDetailClient } from '@/components/features/workouts/WorkoutDetailClient';

export const dynamic = 'force-dynamic';

interface WorkoutDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function WorkoutDetailPage({
  params,
}: WorkoutDetailPageProps) {
  const { id } = await params;
  const { id: userId } = await requirePageUser();
  const workout = await createWorkoutService(getPrisma(), userId).getWorkout(id);

  if (!workout) {
    notFound();
  }

  return <WorkoutDetailClient initialWorkout={workout} />;
}
