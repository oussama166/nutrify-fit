import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';
import { updateJourneySchema } from '@/lib/validation/challenges';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [userId, { id }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).getJourney(id);
    if (!journey) {
      return NextResponse.json(
        { error: 'Parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ journey });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/journeys/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger ce parcours.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [userId, { id }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const body = await request.json().catch(() => null);
    const parsed = updateJourneySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Mise à jour invalide.',
        },
        { status: 400 }
      );
    }

    const journey = await createChallengeService(
      getPrisma(),
      userId
    ).updateJourney(id, parsed.data);
    if (!journey) {
      return NextResponse.json(
        { error: 'Parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ journey });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/journeys/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier ce parcours.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [userId, { id }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const deleted = await createChallengeService(
      getPrisma(),
      userId
    ).deleteJourney(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Parcours introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/journeys/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer ce parcours.' },
      { status: 500 }
    );
  }
}
