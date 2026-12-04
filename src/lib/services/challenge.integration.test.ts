// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from './auth-service';
import { createWaterService } from './water-service';
import {
  ChallengeServiceError,
  createChallengeService,
} from './challenge-service';

describe('Sprint 12 — ChallengeService (auto-métriques, logs, parcours/étapes & isolation A/B)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint12-'));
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
      name: 'Challenge A',
      email: 'challenge-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'Challenge B',
      email: 'challenge-b@nutrifit.test',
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

  it('calcule automatiquement un challenge WATER_DAYS depuis les vraies entrées hydratation', async () => {
    const waterA = createWaterService(prisma, userAId);
    const svcA = createChallengeService(prisma, userAId);

    // Jour 1 : 2200 ml (>= 2000 -> validé)
    await waterA.createEntry({ amount: 1200, unit: 'ML', dayDate: '2026-12-01' });
    await waterA.createEntry({ amount: 1000, unit: 'ML', dayDate: '2026-12-01' });
    // Jour 2 : 1500 ml (< 2000 -> non validé)
    await waterA.createEntry({ amount: 1500, unit: 'ML', dayDate: '2026-12-02' });
    // Jour 3 : 2000 ml (>= 2000 -> validé)
    await waterA.createEntry({ amount: 2000, unit: 'ML', dayDate: '2026-12-03' });

    const challenge = await svcA.createChallenge(
      {
        title: 'Hydratation 7 jours',
        metricType: 'WATER_DAYS',
        targetValue: 7,
        dailyThreshold: 2000,
        unit: 'jours',
        startDate: '2026-12-01',
        endDate: '2026-12-07',
        status: 'ACTIVE',
      },
      new Date('2026-12-04T10:00:00Z')
    );

    expect(challenge.progress.currentValue).toBe(2);
    expect(challenge.progress.percentage).toBe(29);
    expect(challenge.dailyBreakdown).toHaveLength(7);
    expect(challenge.dailyBreakdown[0].achieved).toBe(true);
    expect(challenge.dailyBreakdown[1].achieved).toBe(false);
    expect(challenge.dailyBreakdown[2].achieved).toBe(true);
  });

  it('gère les logs manuels, la pause/reprise et l’auto-complétion quand la cible est atteinte', async () => {
    const svcA = createChallengeService(prisma, userAId);

    const created = await svcA.createChallenge({
      title: 'Mobilité 5 sessions',
      metricType: 'MANUAL_COUNT',
      targetValue: 5,
      unit: 'séances',
      startDate: '2026-12-01',
      endDate: '2026-12-14',
      status: 'ACTIVE',
    });

    // Pause puis reprise
    const paused = await svcA.updateChallenge(created.id, { status: 'PAUSED' });
    expect(paused?.status).toBe('PAUSED');
    const resumed = await svcA.updateChallenge(created.id, { status: 'ACTIVE' });
    expect(resumed?.status).toBe('ACTIVE');

    // Ajout +2 puis +3 -> atteint 5/5 -> COMPLETED avec completedAt renseigné
    const afterFirst = await svcA.addChallengeLog(created.id, {
      dayDate: '2026-12-02',
      value: 2,
      notes: 'Étirements matin',
    });
    expect(afterFirst?.progress.currentValue).toBe(2);
    expect(afterFirst?.progress.percentage).toBe(40);
    expect(afterFirst?.status).toBe('ACTIVE');

    const afterSecond = await svcA.addChallengeLog(created.id, {
      dayDate: '2026-12-04',
      value: 3,
      notes: 'Séance longue',
    });
    expect(afterSecond?.progress.currentValue).toBe(5);
    expect(afterSecond?.progress.percentage).toBe(100);
    expect(afterSecond?.status).toBe('COMPLETED');
    expect(afterSecond?.completedAt).not.toBeNull();

    // Validation bornes sur mise à jour incohérente
    await expect(
      svcA.updateChallenge(created.id, {
        startDate: '2026-12-20',
        endDate: '2026-12-10',
      })
    ).rejects.toBeInstanceOf(ChallengeServiceError);
  });

  it('gère les parcours en étapes ordonnées, les dates de complétion et l’isolation stricte User A/B', async () => {
    const svcA = createChallengeService(prisma, userAId);
    const svcB = createChallengeService(prisma, userBId);

    const journey = await svcA.createJourney({
      title: 'Parcours Boxe 3 étapes',
      category: 'Sports de combat',
      status: 'ACTIVE',
      steps: [
        { title: 'Garde et déplacements' },
        { title: 'Jab-Cross au sac' },
        { title: '6 rounds complets' },
      ],
    });

    expect(journey.steps).toHaveLength(3);
    expect(journey.steps[0].status).toBe('IN_PROGRESS');
    expect(journey.startedAt).not.toBeNull();

    // Validation étape 1 -> étape 2 passe automatiquement IN_PROGRESS
    const afterStep1 = await svcA.updateJourneyStep(
      journey.id,
      journey.steps[0].id,
      { status: 'COMPLETED', notes: 'Bonne posture' }
    );
    expect(afterStep1?.progress.percentage).toBe(33);
    expect(afterStep1?.steps[0].completedAt).not.toBeNull();
    expect(afterStep1?.steps[1].status).toBe('IN_PROGRESS');

    // Validation étapes 2 et 3 -> parcours COMPLETED avec completedAt
    await svcA.updateJourneyStep(journey.id, journey.steps[1].id, {
      status: 'COMPLETED',
    });
    const afterStep3 = await svcA.updateJourneyStep(
      journey.id,
      journey.steps[2].id,
      { status: 'COMPLETED' }
    );
    expect(afterStep3?.progress.percentage).toBe(100);
    expect(afterStep3?.status).toBe('COMPLETED');
    expect(afterStep3?.completedAt).not.toBeNull();

    // Réouverture de l'étape 3 -> parcours redevient ACTIVE et completedAt = null
    const reopened = await svcA.updateJourneyStep(
      journey.id,
      journey.steps[2].id,
      { status: 'TODO' }
    );
    expect(reopened?.status).toBe('ACTIVE');
    expect(reopened?.completedAt).toBeNull();

    // Isolation stricte User B
    const hubB = await svcB.getHubOverview();
    expect(hubB.challenges).toHaveLength(0);
    expect(hubB.journeys).toHaveLength(0);

    expect(await svcB.getJourney(journey.id)).toBeNull();
    expect(
      await svcB.updateJourneyStep(journey.id, journey.steps[0].id, {
        status: 'TODO',
      })
    ).toBeNull();
    expect(await svcB.deleteJourney(journey.id)).toBe(false);
  });
});
