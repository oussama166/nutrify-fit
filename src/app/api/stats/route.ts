import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  createStatsService,
  type StatsRange,
} from '@/lib/services/stats-service';

const ALLOWED_RANGES = new Set<StatsRange>(['7d', '30d', '90d']);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const raw = (searchParams.get('period') ?? '30d') as StatsRange;

    if (!ALLOWED_RANGES.has(raw)) {
      return NextResponse.json(
        { error: 'Période invalide (attendu : 7d, 30d ou 90d).' },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const overview = await createStatsService(getPrisma(), userId).getOverview(
      raw
    );

    return NextResponse.json({ overview });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/stats error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les statistiques.' },
      { status: 500 }
    );
  }
}
