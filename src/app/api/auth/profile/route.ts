import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { updateProfileSchema } from '@/lib/validation/auth';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';
import {
  getSessionCookieOptions,
  getSessionMaxAgeSeconds,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth/session';

export async function PATCH(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Nom invalide.' },
        { status: 400 }
      );
    }

    const service = createAuthService(getPrisma());
    const user = await service.updateProfile(userId, parsed.data.name);

    const maxAge = getSessionMaxAgeSeconds(false);
    const token = await signSessionToken(
      { userId: user.id, email: user.email, name: user.name },
      maxAge
    );

    const response = NextResponse.json({ user });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(maxAge, request)
    );
    return response;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return unauthorizedResponse();
    }
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Impossible de mettre à jour le profil.' },
      { status: 500 }
    );
  }
}
