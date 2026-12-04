import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import {
  combatSessionTypeEnum,
  combatStatsPeriodEnum,
} from '@/lib/validation/combat';

export async function GET(request: Request) {
  try {
    const userId = await requireApiUserId();
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') ?? '30d';
    const parsedPeriod = combatStatsPeriodEnum.safeParse(rawPeriod);

    if (!parsedPeriod.success) {
      return NextResponse.json(
        { error: 'Période invalide (attendu : 7d, 30d, 90d ou all).' },
        { status: 400 }
      );
    }

    const disciplineId = searchParams.get('disciplineId') ?? undefined;
    const rawType = searchParams.get('sessionType') ?? undefined;
    let sessionType = undefined;
    if (rawType && rawType !== 'ALL') {
      const parsedType = combatSessionTypeEnum.safeParse(rawType);
      if (!parsedType.success) {
        return NextResponse.json(
          { error: 'Type de séance combat invalide.' },
          { status: 400 }
        );
      }
      sessionType = parsedType.data;
    }

    const overview = await createCombatService(
      getPrisma(),
      userId
    ).getOverview({
      period: parsedPeriod.data,
      disciplineId: disciplineId && disciplineId !== 'ALL' ? disciplineId : undefined,
      sessionType,
    });

    return NextResponse.json({ overview });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/combat/stats error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les statistiques combat.' },
      { status: 500 }
    );
  }
}
