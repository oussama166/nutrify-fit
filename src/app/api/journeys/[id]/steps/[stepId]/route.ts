import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { updateJourneyStepSchema } from '@/lib/validation/challenges';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; stepId: string }> }
) {
  try {
    const [userId, { id, stepId }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const body = await request.json().catch(() => null);
    const parsed = updateJourneyStepSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Mise à jour de l’étape invalide.',
        },
        { status: 400 }
      );
    }

    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).updateJourneyStep(id, stepId, parsed.data);
    if (!journey) {
      return NextResponse.json(
        { error: 'Étape ou parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ journey });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/journeys/[id]/steps/[stepId] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier cette étape.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; stepId: string }> }
) {
  try {
    const [userId, { id, stepId }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).deleteJourneyStep(id, stepId);
    if (!journey) {
      return NextResponse.json(
        { error: 'Étape ou parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ journey });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/journeys/[id]/steps/[stepId] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette étape.' },
      { status: 500 }
    );
  }
}
