import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { CombatTimerClient } from '@/components/features/combat/CombatTimerClient';

export const dynamic = 'force-dynamic';

function parseBoundedInt(
  value: string | string[] | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export default async function CombatTimerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id: userId }, params] = await Promise.all([
    requirePageUser(),
    searchParams,
  ]);

  const disciplines = await createCombatService(
    getPrisma(),
    userId
  ).listDisciplines();

  const disciplineIdParam = Array.isArray(params.disciplineId)
    ? params.disciplineId[0]
    : params.disciplineId;

  const validDisciplineId =
    disciplineIdParam && disciplines.some((d) => d.id === disciplineIdParam)
      ? disciplineIdParam
      : disciplines[0]?.id;

  return (
    <CombatTimerClient
      disciplines={disciplines}
      initialDisciplineId={validDisciplineId}
      initialConfig={{
        roundCount: parseBoundedInt(params.rounds, 5, 1, 50),
        roundDurationSec: parseBoundedInt(params.roundSec, 180, 10, 3600),
        restDurationSec: parseBoundedInt(params.restSec, 60, 0, 1800),
      }}
    />
  );
}
