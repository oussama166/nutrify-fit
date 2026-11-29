import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createWeightService } from '@/lib/services/weight-service';
import {
  createWeightEntrySchema,
  statsPeriodEnum,
} from '@/lib/validation/biometrics';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') ?? '30d';
    const parsedPeriod = statsPeriodEnum.safeParse(rawPeriod);

    if (!parsedPeriod.success) {
      return NextResponse.json(
        { error: 'Période invalide (attendu : 7d, 30d, 90d ou all).' },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const overview = await createWeightService(getPrisma(), userId).getOverview(
      parsedPeriod.data
    );

    return NextResponse.json({ overview });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/weight error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger le suivi du poids.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createWeightEntrySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données de pesée invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const entry = await createWeightService(getPrisma(), userId).createEntry(
      parsed.data
    );

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('POST /api/weight error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette pesée.' },
      { status: 500 }
    );
  }
}
