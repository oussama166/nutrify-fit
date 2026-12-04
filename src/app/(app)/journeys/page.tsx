import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { JourneysClient } from '@/components/features/challenges/JourneysClient';

export const dynamic = 'force-dynamic';

export default async function JourneysPage() {
  const { id: userId } = await requirePageUser();
  const journeys = await createChallengeService(
    getPrisma(),
    userId
  ).listJourneys();

  return <JourneysClient initialJourneys={journeys} />;
}
