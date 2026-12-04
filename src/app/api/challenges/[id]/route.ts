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
import { updateChallengeSchema } from '@/lib/validation/challenges';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const [userId, { id }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const challenge = await createChallengeService(
      getPrisma(),
      userId
    ).getChallenge(id);
    if (!challenge) {
      return NextResponse.json(
        { error: 'Challenge introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ challenge });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/challenges/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger ce challenge.' },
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
    const parsed = updateChallengeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Mise à jour invalide.',
        },
        { status: 400 }
      );
    }

    const challenge = await createChallengeService(
      getPrisma(),
      userId
    ).updateChallenge(id, parsed.data);
    if (!challenge) {
      return NextResponse.json(
        { error: 'Challenge introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ challenge });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ChallengeServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('PATCH /api/challenges/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier ce challenge.' },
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
    ).deleteChallenge(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Challenge introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/challenges/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer ce challenge.' },
      { status: 500 }
    );
  }
}
