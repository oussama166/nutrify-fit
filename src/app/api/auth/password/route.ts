import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { changePasswordSchema } from '@/lib/validation/auth';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Données de changement de mot de passe invalides.',
        },
        { status: 400 }
      );
    }

    const service = createAuthService(getPrisma());
    await service.changePassword(
      userId,
      parsed.data.currentPassword,
      parsed.data.newPassword
    );

    return NextResponse.json({ updated: true });
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return unauthorizedResponse();
    }
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Impossible de modifier le mot de passe.' },
      { status: 500 }
    );
  }
}
