import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createOnboardingService } from '@/lib/services/onboarding-service';
import { OnboardingClient } from '@/components/features/onboarding/OnboardingClient';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const { id: userId } = await requirePageUser();
  const state = await createOnboardingService(getPrisma(), userId).getState();

  return <OnboardingClient initialState={state} />;
}
