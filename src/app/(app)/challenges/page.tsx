import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { ChallengesHubClient } from '@/components/features/challenges/ChallengesHubClient';

export const dynamic = 'force-dynamic';

export default async function ChallengesPage() {
  const { id: userId } = await requirePageUser();
  const overview = await createChallengeService(
    getPrisma(),
    userId
  ).getHubOverview();

  return <ChallengesHubClient initialOverview={overview} />;
}
