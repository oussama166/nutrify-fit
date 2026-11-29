/**
 * Configuration centralisée des variables d'environnement côté serveur.
 * Ne jamais importer ce module dans un composant client ("use client").
 */

export interface ServerDatabaseEnv {
  url: string;
  authToken?: string;
  isRemoteTurso: boolean;
}

export function getDatabaseEnv(): ServerDatabaseEnv {
  const rawUrl = process.env.DATABASE_URL?.trim() || 'file:./dev.db';
  const rawToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;
  const isRemoteTurso =
    rawUrl.startsWith('libsql://') ||
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://');

  if (isRemoteTurso && !rawToken && !rawUrl.startsWith('http://127.0.0.1') && !rawUrl.startsWith('http://localhost')) {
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

export function getDefaultTimezone(): string {
  return process.env.DEFAULT_TIMEZONE?.trim() || 'Europe/Paris';
}
