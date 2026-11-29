import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPrisma } from '@/lib/db/prisma';
import { totpCodeSchema } from '@/lib/validation/auth';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';
import {
  getClearedCookieOptions,
  getSessionCookieOptions,
  getSessionMaxAgeSeconds,
  PENDING_2FA_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPending2faToken,
} from '@/lib/auth/session';
import { checkRateLimit, getClientIpFromRequest } from '@/lib/auth/rate-limit';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const pendingToken = cookieStore.get(PENDING_2FA_COOKIE_NAME)?.value;
    const pending = await verifyPending2faToken(pendingToken);

    if (!pending) {
      return NextResponse.json(
        { error: 'Session de vérification 2FA expirée. Veuillez vous reconnecter.' },
        { status: 401 }
      );
    }

    const ip = getClientIpFromRequest(request);
    const limit = checkRateLimit(`2fa:${ip}:${pending.userId}`, {
      windowMs: 10 * 60 * 1000,
      maxAttempts: 15,
    });

    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Trop de tentatives de code 2FA. Réessayez plus tard.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = totpCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Code TOTP invalide.' },
        { status: 400 }
      );
    }

    const service = createAuthService(getPrisma());
    const user = await service.verifyLoginTotp(pending.userId, parsed.data.code);

    const maxAge = getSessionMaxAgeSeconds(pending.rememberMe);
    const sessionToken = await signSessionToken(
      { userId: user.id, email: user.email, name: user.name },
      maxAge
    );

    const response = NextResponse.json({ user });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions(maxAge, request)
    );
    response.cookies.set(
      PENDING_2FA_COOKIE_NAME,
      '',
      getClearedCookieOptions(request)
    );
    return response;
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Erreur lors de la vérification 2FA.' },
      { status: 500 }
    );
  }
}
