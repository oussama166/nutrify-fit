import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';

export async function POST() {
  try {
    const userId = await requireApiUserId();
    const service = createAuthService(getPrisma());
    const setup = await service.initiateTotp(userId);
    return NextResponse.json(setup);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return unauthorizedResponse();
    }
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Impossible d’initialiser la double authentification.' },
      { status: 500 }
    );
  }
}
