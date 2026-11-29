import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { PrismaClient } from '@/generated/prisma/client';
import { checkRateLimit, getClientIpFromRequest } from '@/lib/auth/rate-limit';

export const SHORTCUT_TOKEN_PREFIX = 'nf_sc_';
const DEV_FALLBACK_PEPPER =
  'nutrifit-local-dev-only-shortcut-pepper-change-in-production-32chars';

export interface GeneratedShortcutToken {
  rawToken: string;
  tokenPrefix: string;
  tokenHash: string;
}

export interface AuthenticatedShortcutContext {
  userId: string;
  tokenId: string;
  tokenName: string;
}

export class ShortcutAuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 401, code = 'SHORTCUT_UNAUTHORIZED') {
    super(message);
    this.name = 'ShortcutAuthError';
    this.status = status;
    this.code = code;
  }
}

function getTokenPepper(): string {
  const raw = process.env.SHORTCUT_TOKEN_PEPPER?.trim();
  if (raw && raw.length >= 16) {
    return raw;
  }
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL === '1') {
    throw new Error(
      'SHORTCUT_TOKEN_PEPPER (>= 16 caractères) est obligatoire en environnement de production.'
    );
  }
  return DEV_FALLBACK_PEPPER;
}

export function hashShortcutToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', getTokenPepper())
    .update(rawToken)
    .digest('hex');
}

/**
 * Génère un nouveau token Apple Shortcuts aléatoire (`nf_sc_...`).
 * Le `rawToken` n'est jamais persisté en base : seul `tokenHash` (HMAC-SHA256)
 * et `tokenPrefix` (affichage partiel) sont enregistrés.
 */
export function generateShortcutToken(): GeneratedShortcutToken {
  const randomPart = crypto.randomBytes(24).toString('base64url');
  const rawToken = `${SHORTCUT_TOKEN_PREFIX}${randomPart}`;
  const tokenPrefix = rawToken.slice(0, 14);
  const tokenHash = hashShortcutToken(rawToken);

  return { rawToken, tokenPrefix, tokenHash };
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) return null;

  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;

  const token = match[1].trim();
  if (!token.startsWith(SHORTCUT_TOKEN_PREFIX) || token.length < 24) {
    return null;
  }
  return token;
}

export function extractIdempotencyKey(
  request: Request,
  bodyKey?: string | null
): string | undefined {
  const headerKey =
    request.headers.get('idempotency-key') ??
    request.headers.get('x-idempotency-key');
  const raw = (headerKey ?? bodyKey ?? '').trim();
  if (!raw) return undefined;
  return raw;
}

/**
 * Authentifie une requête Apple Shortcuts (`Authorization: Bearer nf_sc_...`),
 * applique le rate limiting par IP + empreinte de token, vérifie la non-révocation
 * et la non-expiration, puis met à jour `lastUsedAt`.
 */
export async function authenticateShortcutRequest(
  request: Request,
  prisma: PrismaClient,
  now: Date = new Date()
): Promise<AuthenticatedShortcutContext> {
  const rawToken = extractBearerToken(request);
  if (!rawToken) {
    throw new ShortcutAuthError(
      'Token Apple Shortcuts absent ou mal formé. Envoyez un en-tête "Authorization: Bearer nf_sc_...".',
      401,
      'TOKEN_MISSING'
    );
  }

  const tokenHash = hashShortcutToken(rawToken);
  const ip = getClientIpFromRequest(request);
  const rate = checkRateLimit(`shortcut:${ip}:${tokenHash.slice(0, 12)}`, {
    windowMs: 60 * 1000,
    maxAttempts: 60,
  });

  if (!rate.allowed) {
    throw new ShortcutAuthError(
      `Limite de requêtes atteinte. Réessayez dans ${rate.retryAfterSec} secondes.`,
      429,
      'RATE_LIMITED'
    );
  }

  const record = await prisma.shortcutToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      name: true,
      revokedAt: true,
      expiresAt: true,
    },
  });

  if (!record) {
    throw new ShortcutAuthError(
      'Token Apple Shortcuts invalide.',
      401,
      'TOKEN_INVALID'
    );
  }

  if (record.revokedAt) {
    throw new ShortcutAuthError(
      'Ce token Apple Shortcuts a été révoqué. Générez-en un nouveau dans Paramètres.',
      401,
      'TOKEN_REVOKED'
    );
  }

  if (record.expiresAt && record.expiresAt.getTime() <= now.getTime()) {
    throw new ShortcutAuthError(
      'Ce token Apple Shortcuts a expiré. Générez-en un nouveau dans Paramètres.',
      401,
      'TOKEN_EXPIRED'
    );
  }

  await prisma.shortcutToken.update({
    where: { id: record.id },
    data: { lastUsedAt: now },
  });

  return {
    userId: record.userId,
    tokenId: record.id,
    tokenName: record.name,
  };
}

export function shortcutErrorResponse(error: unknown) {
  if (error instanceof ShortcutAuthError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }
  return null;
}
