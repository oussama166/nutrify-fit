import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { JourneyDetailClient } from '@/components/features/challenges/JourneyDetailClient';

export const dynamic = 'force-dynamic';

export default async function JourneyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id: userId }, { id }] = await Promise.all([
    requirePageUser(),
    params,
  ]);

  const journey = await createChallengeService(getPrisma(), userId).getJourney(
    id
  );
  if (!journey) {
    notFound();
  }

  return <JourneyDetailClient initialJourney={journey} />;
}
