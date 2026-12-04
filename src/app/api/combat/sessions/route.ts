import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  CombatServiceError,
  createCombatService,
} from '@/lib/services/combat-service';
import {
  combatSessionTypeEnum,
  combatStatsPeriodEnum,
  createCombatSessionSchema,
} from '@/lib/validation/combat';

export async function GET(request: Request) {
  try {
    const userId = await requireApiUserId();
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') ?? '30d';
    const parsedPeriod = combatStatsPeriodEnum.safeParse(rawPeriod);
    if (!parsedPeriod.success) {
      return NextResponse.json(
        { error: 'Période invalide.' },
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
          { error: 'Type de séance invalide.' },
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

    return NextResponse.json({ sessions: overview.sessions, stats: overview.stats });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/combat/sessions error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les séances de combat.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createCombatSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Données de séance invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const session = await createCombatService(
      getPrisma(),
      userId
    ).createSession(parsed.data);

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof CombatServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/combat/sessions error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette séance.' },
      { status: 500 }
    );
  }
}
