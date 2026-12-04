import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { createGoalsService } from '@/lib/services/goals-service';
import { getDayDateForInstant } from '@/lib/domain/date';
import { CombatSessionFormClient } from '@/components/features/combat/CombatSessionFormClient';

export const dynamic = 'force-dynamic';

function parseBoundedInt(
  value: string | string[] | undefined,
  min: number,
  max: number
): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.max(min, Math.min(max, parsed));
}

export default async function NewCombatSessionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const prisma = getPrisma();
  const [{ id: userId }, params] = await Promise.all([
    requirePageUser(),
    searchParams,
  ]);

  const combatService = createCombatService(prisma, userId);
  const [disciplines, techniques, goals] = await Promise.all([
    combatService.listDisciplines(),
    combatService.listTechniques(),
    createGoalsService(prisma, userId).getGoals(),
  ]);

  const todayDayDate = getDayDateForInstant(new Date(), goals.timezone);
  const disciplineIdParam = Array.isArray(params.disciplineId)
    ? params.disciplineId[0]
    : params.disciplineId;

  return (
    <CombatSessionFormClient
      initialDisciplines={disciplines}
      initialTechniques={techniques}
      defaultDayDate={todayDayDate}
      prefill={{
        disciplineId: disciplineIdParam || undefined,
        rounds: parseBoundedInt(params.rounds, 1, 50),
        roundSec: parseBoundedInt(params.roundSec, 10, 3600),
        restSec: parseBoundedInt(params.restSec, 0, 1800),
      }}
    />
  );
}
