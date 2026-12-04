import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { CombatTechniquesClient } from '@/components/features/combat/CombatTechniquesClient';

export const dynamic = 'force-dynamic';

export default async function CombatTechniquesPage() {
  const { id: userId } = await requirePageUser();
  const service = createCombatService(getPrisma(), userId);

  const [disciplines, techniques] = await Promise.all([
    service.listDisciplines(),
    service.listTechniques(),
  ]);

  return (
    <CombatTechniquesClient
      initialDisciplines={disciplines}
      initialTechniques={techniques}
    />
  );
}
