/**
 * Configuration centralisée des variables d'environnement côté serveur.
 * Ne jamais importer ce module dans un composant client ("use client").
 */

export interface ServerDatabaseEnv {
  url: string;
  authToken?: string;
  isRemoteTurso: boolean;
}

export interface ServerEnvAudit {
  ok: boolean;
  mode: 'turso' | 'sqlite';
  isHostedVercel: boolean;
  errors: string[];
  warnings: string[];
}

export function getDatabaseEnv(
  env: NodeJS.ProcessEnv = process.env
): ServerDatabaseEnv {
  const rawUrl = env.DATABASE_URL?.trim() || 'file:./dev.db';
  const rawToken = env.DATABASE_AUTH_TOKEN?.trim() || undefined;
  const isRemoteTurso =
    rawUrl.startsWith('libsql://') ||
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://');

  if (
    isRemoteTurso &&
    !rawToken &&
    !rawUrl.startsWith('http://127.0.0.1') &&
    !rawUrl.startsWith('http://localhost')
  ) {
    throw new Error(
      'DATABASE_AUTH_TOKEN est requis lorsque DATABASE_URL pointe vers une instance Turso/libSQL distante.'
    );
  }

  return {
    url: rawUrl,
    authToken: rawToken,
    isRemoteTurso,
  };
}

/**
 * Audite la cohérence des variables d'environnement serveur avant démarrage / déploiement.
 * N'inclut jamais les valeurs secrètes dans les messages retournés.
 */
export function validateServerEnv(
  env: NodeJS.ProcessEnv = process.env
): ServerEnvAudit {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isHostedVercel = env.VERCEL === '1';

  const rawUrl = env.DATABASE_URL?.trim() || '';
  const rawToken = env.DATABASE_AUTH_TOKEN?.trim() || '';
  const isRemoteTurso =
    rawUrl.startsWith('libsql://') ||
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://');

  if (isHostedVercel) {
    if (!rawUrl || rawUrl.startsWith('file:')) {
      errors.push(
        'DATABASE_URL doit pointer vers une base Turso/libSQL distante (libsql://...) sur Vercel (SQLite local file: est éphémère en serverless).'
      );
    }
    if (isRemoteTurso && !rawToken) {
      errors.push(
        'DATABASE_AUTH_TOKEN est obligatoire pour se connecter à Turso.'
      );
    }
    const sessionSecret = env.SESSION_SECRET?.trim() || '';
    if (sessionSecret.length < 32) {
      errors.push(
        'SESSION_SECRET (>= 32 caractères) est obligatoire en production Vercel.'
      );
    }
    const shortcutPepper = env.SHORTCUT_TOKEN_PEPPER?.trim() || '';
    if (shortcutPepper.length < 16) {
      errors.push(
        'SHORTCUT_TOKEN_PEPPER (>= 16 caractères) est obligatoire en production Vercel.'
      );
    }
    const appUrl = env.NEXT_PUBLIC_APP_URL?.trim() || '';
    if (appUrl && !appUrl.startsWith('https://')) {
      warnings.push(
        'NEXT_PUBLIC_APP_URL devrait utiliser https:// en environnement hébergé.'
      );
    }
  } else {
    if (
      isRemoteTurso &&
      !rawToken &&
      !rawUrl.startsWith('http://127.0.0.1') &&
      !rawUrl.startsWith('http://localhost')
    ) {
      errors.push(
        'DATABASE_AUTH_TOKEN est requis pour une URL Turso/libSQL distante.'
      );
    }
    if ((env.SESSION_SECRET?.trim() || '').length < 32) {
      warnings.push(
        'SESSION_SECRET non défini en local : fallback de développement actif (interdit en production).'
      );
    }
  }

  // Vérification de sécurité : aucun secret ne doit être exposé via NEXT_PUBLIC_
  for (const key of Object.keys(env)) {
    if (
      key.startsWith('NEXT_PUBLIC_') &&
      /(SECRET|TOKEN|PASSWORD|PEPPER|AUTH_TOKEN|PRIVATE|API_KEY)/i.test(key) &&
      (env[key]?.trim() || '').length > 0
    ) {
      errors.push(
        `Variable sensible exposée au navigateur détectée : ${key} ne doit jamais être préfixée par NEXT_PUBLIC_.`
      );
    }
  }

  return {
    ok: errors.length === 0,
    mode: isRemoteTurso ? 'turso' : 'sqlite',
    isHostedVercel,
    errors,
    warnings,
  };
}

export function isGeminiConfigured(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return (env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || '').length >= 10;
}

export function getDefaultTimezone(): string {
  return process.env.DEFAULT_TIMEZONE?.trim() || 'Europe/Paris';
}
