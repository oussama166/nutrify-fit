import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { createGoalsService } from '@/lib/services/goals-service';
import { getDayDateForInstant } from '@/lib/domain/date';
import { ChallengeDetailClient } from '@/components/features/challenges/ChallengeDetailClient';

export const dynamic = 'force-dynamic';

export default async function ChallengeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const prisma = getPrisma();
  const [{ id: userId }, { id }] = await Promise.all([
    requirePageUser(),
    params,
  ]);

  const [challenge, goals] = await Promise.all([
    createChallengeService(prisma, userId).getChallenge(id),
    createGoalsService(prisma, userId).getGoals(),
  ]);

  if (!challenge) {
    notFound();
  }

  const todayDayDate = getDayDateForInstant(new Date(), goals.timezone);

  return (
    <ChallengeDetailClient
      initialChallenge={challenge}
      todayDayDate={todayDayDate}
    />
  );
}
