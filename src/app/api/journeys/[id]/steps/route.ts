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
import { createJourneyStepSchema } from '@/lib/validation/challenges';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [userId, { id }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const body = await request.json().catch(() => null);
    const parsed = createJourneyStepSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Étape invalide.',
        },
        { status: 400 }
      );
    }

    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).addJourneyStep(id, parsed.data);
    if (!journey) {
      return NextResponse.json(
        { error: 'Parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ journey }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ChallengeServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/journeys/[id]/steps error:', error);
    return NextResponse.json(
      { error: 'Impossible d’ajouter cette étape.' },
      { status: 500 }
    );
  }
}
