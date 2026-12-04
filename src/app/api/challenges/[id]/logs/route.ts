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
import { createChallengeLogSchema } from '@/lib/validation/challenges';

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
    const parsed = createChallengeLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Entrée de progression invalide.',
        },
        { status: 400 }
      );
    }

    const challenge = await createChallengeService(
      getPrisma(),
      userId
    ).addChallengeLog(id, parsed.data);
    if (!challenge) {
      return NextResponse.json(
        { error: 'Challenge introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ challenge }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ChallengeServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/challenges/[id]/logs error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette progression.' },
      { status: 500 }
    );
  }
}
