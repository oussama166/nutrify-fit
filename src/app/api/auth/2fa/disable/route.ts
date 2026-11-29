import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { disableTotpSchema } from '@/lib/validation/auth';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json();
    const parsed = disableTotpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Mot de passe requis.' },
        { status: 400 }
      );
    }

    const service = createAuthService(getPrisma());
    const user = await service.disableTotp(userId, parsed.data.password);
    return NextResponse.json({ user, totpEnabled: user.totpEnabled });
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return unauthorizedResponse();
    }
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Impossible de désactiver la double authentification.' },
      { status: 500 }
    );
  }
}
