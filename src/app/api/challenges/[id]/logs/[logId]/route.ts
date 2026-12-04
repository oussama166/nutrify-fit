import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createChallengeService } from '@/lib/services/challenge-service';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  try {
    const [userId, { id, logId }] = await Promise.all([
      requireApiUserId(),
      context.params,
    ]);
    const challenge = await createChallengeService(
      getPrisma(),
      userId
    ).deleteChallengeLog(id, logId);
    if (!challenge) {
      return NextResponse.json(
        { error: 'Entrée de progression introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ challenge });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/challenges/[id]/logs/[logId] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette entrée.' },
      { status: 500 }
    );
  }
}
