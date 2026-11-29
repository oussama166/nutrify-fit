import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';

export interface SafeSessionUser {
  id: string;
  email: string;
  name: string;
  totpEnabled: boolean;
}

export class UnauthorizedError extends Error {
  readonly code = 'UNAUTHORIZED';
  readonly status = 401;

  constructor(message = 'Authentification requise.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export function isUnauthorizedError(error: unknown): error is UnauthorizedError {
  return error instanceof UnauthorizedError;
}

export function unauthorizedResponse(message = 'Authentification requise.') {
  return NextResponse.json({ error: message }, { status: 401 });
}

/**
 * Lit et vérifie le cookie de session signé (`jose`) côté serveur,
 * puis confirme l'existence réelle du compte en base sans jamais sélectionner de secrets.
 */
export async function getSessionUser(): Promise<SafeSessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      name: true,
      totpEnabled: true,
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name ?? payload.name,
    totpEnabled: user.totpEnabled,
  };
}

/**
 * À appeler dans les Server Components des pages privées `(app)`.
 * Redirige vers `/login` si la session est absente ou invalide.
 */
export async function requirePageUser(): Promise<SafeSessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

/**
 * À appeler dans les Route Handlers `/api/*` protégés.
 * Lève `UnauthorizedError` (HTTP 401) si la session est absente ou invalide.
 */
export async function requireApiUserId(): Promise<string> {
  const user = await getSessionUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user.id;
}

/**
 * Résolution centralisée de l'utilisateur authentifié courant.
 * Remplace l'ancien utilisateur démo hardcodé des Sprints 3 à 6.
 */
export async function getActiveUserId(): Promise<string> {
  return requireApiUserId();
}

export function getTodayDayDate(timezone = 'Europe/Paris'): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}
