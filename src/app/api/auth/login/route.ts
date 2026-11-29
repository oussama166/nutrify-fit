import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import { loginSchema } from '@/lib/validation/auth';
import { createAuthService } from '@/lib/services/auth-service';
import {
  getClearedCookieOptions,
  getPending2faCookieOptions,
  getSessionCookieOptions,
  getSessionMaxAgeSeconds,
  PENDING_2FA_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  signPending2faToken,
  signSessionToken,
} from '@/lib/auth/session';
import { checkRateLimit, getClientIpFromRequest } from '@/lib/auth/rate-limit';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Identifiants invalides.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const ip = getClientIpFromRequest(request);
    const limit = checkRateLimit(`login:${ip}:${parsed.data.email}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 25,
    });

    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Trop de tentatives de connexion. Réessayez plus tard.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const service = createAuthService(getPrisma());
    const result = await service.login(parsed.data.email, parsed.data.password);

    if (result.status === 'invalid') {
      return NextResponse.json(
        { error: 'Adresse e-mail ou mot de passe incorrect.' },
        { status: 401 }
      );
    }

    if (result.status === 'requires_2fa') {
      const pendingToken = await signPending2faToken({
        userId: result.user.id,
        rememberMe: parsed.data.rememberMe,
      });
      const response = NextResponse.json({
        requires2fa: true,
        email: result.user.email,
      });
      response.cookies.set(
        PENDING_2FA_COOKIE_NAME,
        pendingToken,
        getPending2faCookieOptions(request)
      );
      response.cookies.set(
        SESSION_COOKIE_NAME,
        '',
        getClearedCookieOptions(request)
      );
      return response;
    }

    const maxAge = getSessionMaxAgeSeconds(parsed.data.rememberMe);
    const token = await signSessionToken(
      {
        userId: result.user.id,
        email: result.user.email,
        name: result.user.name,
      },
      maxAge
    );

    const response = NextResponse.json({
      requires2fa: false,
      user: result.user,
    });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(maxAge, request)
    );
    response.cookies.set(
      PENDING_2FA_COOKIE_NAME,
      '',
      getClearedCookieOptions(request)
    );
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Impossible de vous connecter pour le moment.' },
      { status: 500 }
    );
  }
}
