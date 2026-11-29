import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createMealService } from '@/lib/services/meal-service';
import { isValidDayDate } from '@/lib/domain/date';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date') ?? undefined;

    if (dateParam && !isValidDayDate(dateParam)) {
      return NextResponse.json(
        { error: 'Format de date invalide (attendu : YYYY-MM-DD).' },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createMealService(getPrisma(), userId);
    const journal = await service.getDailyJournal(dateParam);

    return NextResponse.json({ journal });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/meals error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger le journal des repas.' },
      { status: 500 }
    );
  }
}
