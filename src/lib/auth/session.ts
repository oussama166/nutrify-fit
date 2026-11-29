import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE_NAME = 'nf_session';
export const PENDING_2FA_COOKIE_NAME = 'nf_2fa_pending';

const DEFAULT_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 jours
const PENDING_2FA_MAX_AGE = 60 * 5; // 5 minutes
const DEV_FALLBACK_SECRET =
  'nutrifit-local-dev-only-session-secret-change-in-production-32chars';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  exp?: number;
  iat?: number;
}

export interface Pending2faPayload {
  userId: string;
  rememberMe: boolean;
}

export function getSessionMaxAgeSeconds(rememberMe = false): number {
  if (rememberMe) {
    return 60 * 60 * 24 * 30; // 30 jours
  }
  const envVal = Number(process.env.SESSION_MAX_AGE_SECONDS);
  if (Number.isFinite(envVal) && envVal >= 300) {
    return Math.round(envVal);
  }
  return DEFAULT_SESSION_MAX_AGE;
}

function getSecretKey(): Uint8Array {
  const raw = process.env.SESSION_SECRET?.trim();
  if (raw && raw.length >= 32) {
    return new TextEncoder().encode(raw);
  }
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL === '1') {
    throw new Error(
      'SESSION_SECRET (>= 32 caractères) est obligatoire en environnement de production.'
    );
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export async function signSessionToken(
  payload: { userId: string; email: string; name: string },
  maxAgeSeconds = getSessionMaxAgeSeconds(false)
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    scope: 'session',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt(now)
    .setExpirationTime(now + maxAgeSeconds)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      payload.scope !== 'session' ||
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      exp: payload.exp,
      iat: payload.iat,
    };
  } catch {
    return null;
  }
}

export async function signPending2faToken(
  payload: Pending2faPayload
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    scope: '2fa_pending',
    rememberMe: payload.rememberMe,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt(now)
    .setExpirationTime(now + PENDING_2FA_MAX_AGE)
    .sign(getSecretKey());
}

export async function verifyPending2faToken(
  token: string | undefined | null
): Promise<Pending2faPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (payload.scope !== '2fa_pending' || typeof payload.sub !== 'string') {
      return null;
    }
    return {
      userId: payload.sub,
      rememberMe: payload.rememberMe === true,
    };
  } catch {
    return null;
  }
}

export function shouldUseSecureCookie(request?: Request): boolean {
  if (process.env.VERCEL === '1') return true;
  if (request) {
    const forwardedProto = request.headers.get('x-forwarded-proto');
    if (forwardedProto?.split(',')[0]?.trim() === 'https') return true;
    try {
      if (new URL(request.url).protocol === 'https:') return true;
    } catch {
      // Ignore invalid URL
    }
    return false;
  }
  return process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') === true;
}

export function getSessionCookieOptions(maxAgeSeconds: number, request?: Request) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookie(request),
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export function getPending2faCookieOptions(request?: Request) {
  return getSessionCookieOptions(PENDING_2FA_MAX_AGE, request);
}

export function getClearedCookieOptions(request?: Request) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookie(request),
    path: '/',
    maxAge: 0,
  };
}
