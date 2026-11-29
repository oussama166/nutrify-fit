import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  authenticateShortcutRequest,
  shortcutErrorResponse,
} from '@/lib/auth/shortcut-token';
import { createShortcutService } from '@/lib/services/shortcut-service';
import { isValidDayDate } from '@/lib/domain/date';

export async function GET(request: Request) {
  try {
    const prisma = getPrisma();
    const auth = await authenticateShortcutRequest(request, prisma);

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date') ?? undefined;
    if (dateParam && !isValidDayDate(dateParam)) {
      return NextResponse.json(
        {
          error: 'Format de date invalide (attendu : YYYY-MM-DD).',
          code: 'INVALID_DATE',
        },
        { status: 400 }
      );
    }

    const summary = await createShortcutService(
      prisma,
      auth.userId
    ).getTodaySummary(dateParam);

    return NextResponse.json({ summary });
  } catch (error) {
    const authRes = shortcutErrorResponse(error);
    if (authRes) return authRes;

    console.error('GET /api/v1/shortcut/today error:', error);
    return NextResponse.json(
      {
        error: 'Impossible de charger le résumé du jour.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}
