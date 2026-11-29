import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import { getDatabaseEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/**
 * Endpoint public de santé (`/api/health`).
 * Vérifie la connectivité réelle à la base (SQLite local ou Turso distant)
 * sans jamais exposer d'URL, de token ni de secret serveur.
 */
export async function GET() {
  try {
    const dbEnv = getDatabaseEnv();
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        status: 'ok',
        database: 'connected',
        mode: dbEnv.isRemoteTurso ? 'turso' : 'sqlite',
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'error',
        database: 'unreachable',
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
}
