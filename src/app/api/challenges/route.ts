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
import {
  challengeStatusSchema,
  createChallengeSchema,
} from '@/lib/validation/challenges';

export async function GET(request: Request) {
  try {
    const userId = await requireApiUserId();
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get('status');

    let statusFilter = undefined;
    if (rawStatus && rawStatus !== 'ALL') {
      const parsed = challengeStatusSchema.safeParse(rawStatus);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Statut de challenge invalide.' },
          { status: 400 }
        );
      }
      statusFilter = parsed.data;
    }

    const challenges = await createChallengeService(
      getPrisma(),
      userId
    ).listChallenges(statusFilter);

    return NextResponse.json({ challenges });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/challenges error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger vos challenges.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createChallengeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Données de challenge invalides.',
        },
        { status: 400 }
      );
    }

    const challenge = await createChallengeService(
      getPrisma(),
      userId
    ).createChallenge(parsed.data);

    return NextResponse.json({ challenge }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ChallengeServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/challenges error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer ce challenge.' },
      { status: 500 }
    );
  }
}
