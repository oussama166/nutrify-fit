// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from './auth-service';
import { CombatServiceError, createCombatService } from './combat-service';

describe('Sprint 11 — CombatService (disciplines, techniques, séances, snapshots & isolation A/B)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint11-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl, DATABASE_AUTH_TOKEN: '' },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const auth = createAuthService(prisma);
    const userA = await auth.register({
      name: 'Combattant A',
      email: 'combat-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'Combattant B',
      email: 'combat-b@nutrifit.test',
      password: 'PasswordB2026!',
      goalPreset: 'cut',
      timezone: 'Europe/Paris',
    });
    userAId = userA.id;
    userBId = userB.id;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('initialise idempotemment Boxe anglaise, Kickboxing et Muay Thaï avec techniques de base', async () => {
    const svcA = createCombatService(prisma, userAId);
    const disciplines = await svcA.listDisciplines();

    expect(disciplines.map((d) => d.name)).toEqual([
      'Boxe anglaise',
      'Kickboxing',
      'Muay Thaï',
    ]);
    expect(disciplines.every((d) => d.isDefault)).toBe(true);

    const techniques = await svcA.listTechniques();
    expect(techniques.length).toBeGreaterThanOrEqual(9);

    // Un second appel ne crée aucun doublon
    const disciplinesAgain = await svcA.listDisciplines();
    expect(disciplinesAgain).toHaveLength(3);
  });

  it('gère le CRUD disciplines/techniques/séances, les snapshots historiques et les statistiques', async () => {
    const svcA = createCombatService(prisma, userAId);

    // Création discipline personnalisée + rejet doublon
    const mma = await svcA.createDiscipline({ name: 'MMA' });
    expect(mma.slug).toBe('mma');
    expect(mma.isDefault).toBe(false);

    await expect(
      svcA.createDiscipline({ name: 'mma' })
    ).rejects.toMatchObject({ status: 409 });

    // Ajout d'une technique sur MMA
    const takedown = await svcA.createTechnique({
      disciplineId: mma.id,
      name: 'Double leg takedown',
      category: 'Lutte',
      notes: 'Entrée basse sous le jab',
    });
    expect(takedown.disciplineName).toBe('MMA');

    // Création d'une séance MMA (5 rounds x 180s, 60s repos, RPE 8)
    const session = await svcA.createSession({
      disciplineId: mma.id,
      sessionType: 'SPARRING',
      title: 'Sparring MMA complet',
      dayDate: '2026-12-03',
      roundCount: 5,
      roundDurationSec: 180,
      restDurationSec: 60,
      perceivedIntensity: 8,
      notes: 'Bonne défense de lutte',
      techniqueIds: [takedown.id],
    });

    expect(session.workDurationSec).toBe(900);
    expect(session.totalRestDurationSec).toBe(240);
    expect(session.totalDurationSec).toBe(1140);
    expect(session.perceivedIntensity).toBe(8);
    expect(session.techniques).toHaveLength(1);
    expect(session.techniques[0].name).toBe('Double leg takedown');

    // Impossible de supprimer une discipline déjà utilisée par une séance
    await expect(svcA.deleteDiscipline(mma.id)).rejects.toBeInstanceOf(
      CombatServiceError
    );

    // Supprimer la technique du catalogue conserve le snapshot sur la séance passée !
    await svcA.deleteTechnique(takedown.id);
    const reloaded = await svcA.getSession(session.id);
    expect(reloaded).not.toBeNull();
    expect(reloaded!.techniques).toHaveLength(1);
    expect(reloaded!.techniques[0].techniqueId).toBeNull();
    expect(reloaded!.techniques[0].name).toBe('Double leg takedown');

    // Mise à jour des notes de séance
    const updated = await svcA.updateSession(session.id, {
      notes: 'Note mise à jour après débrief',
      perceivedIntensity: 9,
    });
    expect(updated).not.toBeNull();
    expect(updated!.notes).toBe('Note mise à jour après débrief');
    expect(updated!.perceivedIntensity).toBe(9);

    // Vue d'ensemble & agrégations statistiques
    const overview = await svcA.getOverview({ period: 'all' });
    expect(overview.stats.totalSessions).toBe(1);
    expect(overview.stats.totalRounds).toBe(5);
    expect(overview.stats.totalWorkSec).toBe(900);
    expect(overview.stats.avgRpe).toBe(9);
    expect(overview.stats.byDiscipline[0].disciplineName).toBe('MMA');
  });

  it('isole strictement les données entre utilisateur A et utilisateur B', async () => {
    const svcA = createCombatService(prisma, userAId);
    const svcB = createCombatService(prisma, userBId);

    const overviewA = await svcA.getOverview({ period: 'all' });
    expect(overviewA.sessions.length).toBeGreaterThanOrEqual(1);
    const targetSessionId = overviewA.sessions[0].id;
    const mmaA = overviewA.disciplines.find((d) => d.slug === 'mma')!;

    // Utilisateur B ne voit pas les séances ni la discipline custom de A
    const overviewB = await svcB.getOverview({ period: 'all' });
    expect(overviewB.sessions).toHaveLength(0);
    expect(overviewB.disciplines.some((d) => d.slug === 'mma')).toBe(false);

    // Utilisateur B ne peut ni lire, ni modifier, ni supprimer la séance de A
    expect(await svcB.getSession(targetSessionId)).toBeNull();
    expect(
      await svcB.updateSession(targetSessionId, { title: 'Piratage' })
    ).toBeNull();
    expect(await svcB.deleteSession(targetSessionId)).toBe(false);

    // Utilisateur B ne peut pas créer une technique dans la discipline de A
    await expect(
      svcB.createTechnique({
        disciplineId: mmaA.id,
        name: 'Technique interdite',
      })
    ).rejects.toMatchObject({ status: 404 });
  });
});
