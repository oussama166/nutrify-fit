import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  ChallengeServiceError,
  createChallengeService,
} from '@/lib/services/challenge-service';
import { createJourneySchema } from '@/lib/validation/challenges';

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const journeys = await createChallengeService(
      getPrisma(),
      userId
    ).listJourneys();
    return NextResponse.json({ journeys });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/journeys error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger vos parcours.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createJourneySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Données du parcours invalides.',
        },
        { status: 400 }
      );
    }

    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).createJourney(parsed.data);

    return NextResponse.json({ journey }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ChallengeServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/journeys error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer ce parcours.' },
      { status: 500 }
    );
  }
}
