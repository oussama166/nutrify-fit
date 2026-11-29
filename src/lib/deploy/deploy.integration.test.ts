// @vitest-environment node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validateServerEnv } from '@/lib/env';
import { applyLibsqlMigrations } from '@/lib/db/libsql-migrate';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from '@/lib/services/auth-service';
import { createWaterService } from '@/lib/services/water-service';

describe('Sprint 9 — Configuration prod, migration libSQL/Turso, santé & non-exposition des secrets', () => {
  let tmpDir: string;
  let dbUrl: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint9-'));
    dbUrl = `file:${path.join(tmpDir, 'turso-sim.db')}`;
  });

  afterAll(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('valide les variables d’environnement Vercel/Turso et refuse toute configuration non sécurisée', () => {
    // Vercel sans secrets ni URL Turso -> rejeté
    const badVercel = validateServerEnv({
      NODE_ENV: 'production',
      VERCEL: '1',
      DATABASE_URL: 'file:./dev.db',
    });
    expect(badVercel.ok).toBe(false);
    expect(badVercel.errors.length).toBeGreaterThanOrEqual(3);

    // Exposition accidentelle d'un secret via NEXT_PUBLIC_ -> rejeté
    const leakedSecret = validateServerEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'file:./dev.db',
      NEXT_PUBLIC_DATABASE_AUTH_TOKEN: 'should-never-exist',
    });
    expect(leakedSecret.ok).toBe(false);
    expect(leakedSecret.errors.some((e) => e.includes('NEXT_PUBLIC_'))).toBe(true);

    // Configuration production Vercel + Turso valide -> acceptée
    const goodVercel = validateServerEnv({
      NODE_ENV: 'production',
      VERCEL: '1',
      DATABASE_URL: 'libsql://nutrifit-prod-demo.turso.io',
      DATABASE_AUTH_TOKEN: 'turso-server-token-secret',
      SESSION_SECRET: 'a-very-long-random-session-secret-at-least-32-chars',
      SHORTCUT_TOKEN_PEPPER: 'a-strong-shortcut-pepper-16+',
      NEXT_PUBLIC_APP_URL: 'https://nutrifit.vercel.app',
    });
    expect(goodVercel.ok).toBe(true);
    expect(goodVercel.mode).toBe('turso');
    expect(goodVercel.errors).toEqual([]);
  });

  it('applique les migrations via applyLibsqlMigrations de façon idempotente puis exécute un CRUD complet', async () => {
    // 1. Première exécution sur base vierge
    const firstRun = await applyLibsqlMigrations({ url: dbUrl });
    expect(firstRun.applied.length).toBeGreaterThanOrEqual(1);
    expect(firstRun.skipped).toEqual([]);

    // 2. Deuxième exécution : 100 % idempotente (aucune ré-exécution)
    const secondRun = await applyLibsqlMigrations({ url: dbUrl });
    expect(secondRun.applied).toEqual([]);
    expect(secondRun.skipped).toEqual(firstRun.applied);

    // 3. Vérification CRUD réel via PrismaLibSql sur la base migrée
    const prisma = createPrismaClient({ url: dbUrl });
    try {
      const user = await createAuthService(prisma).register({
        name: 'Deploy Check',
        email: 'deploy@nutrifit.test',
        password: 'DeployPassword2026!',
        goalPreset: 'balanced',
        timezone: 'Europe/Paris',
      });

      const waterSvc = createWaterService(prisma, user.id);
      const entry = await waterSvc.createEntry({
        amount: 300,
        unit: 'ML',
        dayDate: '2026-11-29',
        label: 'Test post-migration',
      });
      expect(entry.amountMl).toBe(300);

      const deleted = await waterSvc.deleteEntry(entry.id);
      expect(deleted).toBe(true);
    } finally {
      await prisma.$disconnect();
    }
  });

  it('garantit que .env.example ne contient aucun secret réel ni variable sensible NEXT_PUBLIC_', () => {
    const envExample = fs.readFileSync(
      path.resolve(process.cwd(), '.env.example'),
      'utf8'
    );
    const lines = envExample
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));

    for (const line of lines) {
      const [key, ...rest] = line.split('=');
      const val = rest.join('=').replace(/^"|"$/g, '').trim();

      if (/(SECRET|TOKEN|PEPPER|PASSWORD)/i.test(key)) {
        expect(key.startsWith('NEXT_PUBLIC_')).toBe(false);
        expect(val).toBe('');
      }
    }
  });
});
