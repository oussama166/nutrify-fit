// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createWaterService } from './water-service';
import { createWeightService } from './weight-service';
import { createStatsService } from './stats-service';

describe('Sprint 6 — Hydratation, poids, statistiques et isolation utilisateur', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint6-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const userA = await prisma.user.create({
      data: { email: 'bio-a@nutrifit.test', name: 'Biom A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'bio-b@nutrifit.test', name: 'Biom B' },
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

  it('gère le CRUD eau & poids avec conversions d’unités, tendances 0/1/N mesures et cohérence Stats', async () => {
    const waterSvc = createWaterService(prisma, userAId);
    const weightSvc = createWeightService(prisma, userAId);
    const statsSvc = createStatsService(prisma, userAId);

    const fixedNow = new Date('2026-11-29T12:00:00.000Z');

    // État initial sans données
    const emptyStats = await statsSvc.getOverview('7d', fixedNow);
    expect(emptyStats.weight.trend.status).toBe('empty');
    expect(emptyStats.hydration.loggedDaysCount).toBe(0);
    expect(emptyStats.nutrition.avgCaloriesOnLoggedDays).toBeNull();

    // Eau : 500 ml + 10 fl oz (296 ml) le 2026-11-29
    const w1 = await waterSvc.createEntry(
      { amount: 500, unit: 'ML', dayDate: '2026-11-29', label: 'Matin' },
      fixedNow
    );
    const w2 = await waterSvc.createEntry(
      { amount: 10, unit: 'OZ', dayDate: '2026-11-29', label: 'Verre US' },
      fixedNow
    );
    expect(w2.amountMl).toBe(296);

    const waterDay = await waterSvc.getOverview('2026-11-29', 7, fixedNow);
    expect(waterDay.todayTotalMl).toBe(796);

    // Modification w1 : 500 -> 700 ml
    const w1Updated = await waterSvc.updateEntry(w1.id, {
      amount: 700,
      unit: 'ML',
      label: 'Matin modifié',
    });
    expect(w1Updated?.amountMl).toBe(700);

    // Poids : 1 seule pesée en LB (165 lb = 74.84 kg) -> status 'single_point'
    const wt1 = await weightSvc.createEntry(
      { weight: 165, unit: 'LB', dayDate: '2026-11-25', notes: 'Pesée 1' },
      fixedNow
    );
    expect(wt1.weightKg).toBe(74.84);

    const singleOverview = await weightSvc.getOverview('30d', fixedNow);
    expect(singleOverview.trend.status).toBe('single_point');
    expect(singleOverview.trend.deltaKg).toBeNull();

    // Ajout d'une 2e pesée en KG -> status 'trend'
    const wt2 = await weightSvc.createEntry(
      { weight: 74.0, unit: 'KG', dayDate: '2026-11-29', notes: 'Pesée 2' },
      fixedNow
    );
    expect(wt2.weightKg).toBe(74.0);

    const stats30 = await statsSvc.getOverview('30d', fixedNow);
    expect(stats30.weight.trend.status).toBe('trend');
    expect(stats30.weight.trend.count).toBe(2);
    expect(stats30.weight.trend.latestKg).toBe(74.0);
    // Cohérence stricte entre WaterService et StatsService
    expect(
      stats30.hydration.series.find((d) => d.dayDate === '2026-11-29')?.totalMl
    ).toBe(996);

    // Isolation stricte User B
    const waterSvcB = createWaterService(prisma, userBId);
    const weightSvcB = createWeightService(prisma, userBId);
    expect(await waterSvcB.updateEntry(w1.id, { amount: 100, unit: 'ML' })).toBeNull();
    expect(await waterSvcB.deleteEntry(w1.id)).toBe(false);
    expect(await weightSvcB.updateEntry(wt1.id, { weight: 50, unit: 'KG' })).toBeNull();
    expect(await weightSvcB.deleteEntry(wt1.id)).toBe(false);

    // Suppression propre
    expect(await waterSvc.deleteEntry(w1.id)).toBe(true);
    expect(await waterSvc.deleteEntry(w2.id)).toBe(true);
    expect(await weightSvc.deleteEntry(wt1.id)).toBe(true);
    expect(await weightSvc.deleteEntry(wt2.id)).toBe(true);
  });
});
