import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createDashboardService } from '@/lib/services/dashboard-service';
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
    const service = createDashboardService(getPrisma(), userId);
    const summary = await service.getDailySummary(dateParam);

    return NextResponse.json({ summary });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/dashboard error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger le tableau de bord.' },
      { status: 500 }
    );
  }
}
