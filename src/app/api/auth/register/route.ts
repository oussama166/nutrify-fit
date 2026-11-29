import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import { registerSchema } from '@/lib/validation/auth';
import { AuthServiceError, createAuthService } from '@/lib/services/auth-service';
import {
  getSessionCookieOptions,
  getSessionMaxAgeSeconds,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth/session';
import { checkRateLimit, getClientIpFromRequest } from '@/lib/auth/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = getClientIpFromRequest(request);
    const limit = checkRateLimit(`register:${ip}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 30,
    });

    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Trop de tentatives d’inscription. Réessayez plus tard.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Données d’inscription invalides.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const service = createAuthService(getPrisma());
    const user = await service.register(parsed.data);

    const maxAge = getSessionMaxAgeSeconds(false);
    const token = await signSessionToken(
      { userId: user.id, email: user.email, name: user.name },
      maxAge
    );

    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(maxAge, request)
    );
    return response;
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Impossible de créer le compte pour le moment.' },
      { status: 500 }
    );
  }
}
