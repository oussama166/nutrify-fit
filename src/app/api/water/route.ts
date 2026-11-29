import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createWaterService } from '@/lib/services/water-service';
import { createWaterEntrySchema } from '@/lib/validation/biometrics';
import { isValidDayDate } from '@/lib/domain/date';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date') ?? undefined;
    const periodParam = Number(searchParams.get('days') ?? '7');

    if (dateParam && !isValidDayDate(dateParam)) {
      return NextResponse.json(
        { error: 'Format de date invalide (attendu : YYYY-MM-DD).' },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const overview = await createWaterService(getPrisma(), userId).getOverview(
      dateParam,
      Number.isFinite(periodParam) ? periodParam : 7
    );

    return NextResponse.json({ overview });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/water error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger le suivi d’hydratation.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createWaterEntrySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données d’hydratation invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const entry = await createWaterService(getPrisma(), userId).createEntry(
      parsed.data
    );

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('POST /api/water error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette prise d’eau.' },
      { status: 500 }
    );
  }
}
