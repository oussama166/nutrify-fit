// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createFoodService } from './food-service';
import { createMealService, FoodEntryNotFoundError } from './meal-service';
import { createGoalsService } from './goals-service';
import { createDashboardService } from './dashboard-service';

describe('Sprint 4 — Journal des repas, objectifs, timezone et cohérence Dashboard', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint4-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const userA = await prisma.user.create({
      data: { email: 'sprint4-a@nutrifit.test', name: 'Thomas Test' },
    });
    const userB = await prisma.user.create({
      data: { email: 'sprint4-b@nutrifit.test', name: 'Autre Utilisateur' },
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

  it('calcule les totaux par repas/journée, garantit la cohérence Dashboard ↔ Journal, puis gère édition et suppression', async () => {
    const foodSvc = createFoodService(prisma, userAId);
    const mealSvc = createMealService(prisma, userAId);
    const dashSvc = createDashboardService(prisma, userAId);

    const chicken = await foodSvc.createFood({
      name: 'Blanc de poulet',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 165,
      proteinG: 31,
      carbsG: 0,
      fatG: 3.6,
      fiberG: 0,
      isFavorite: true,
    });

    const rice = await foodSvc.createFood({
      name: 'Riz basmati cuit',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 130,
      proteinG: 2.7,
      carbsG: 28,
      fatG: 0.3,
      fiberG: 0.4,
      isFavorite: false,
    });

    // 1. Ajout de deux aliments sur 2026-11-15
    const entry1 = await foodSvc.logFoodToMeal(
      {
        foodId: chicken.id,
        quantity: 200, // 330 kcal, 62 g P
        unit: 'G',
        mealCategory: 'LUNCH',
        dayDate: '2026-11-15',
      },
      '2026-11-15'
    );
    const entry2 = await foodSvc.logFoodToMeal(
      {
        foodId: rice.id,
        quantity: 150, // 195 kcal, 4.1 g P, 42 g G, 0.5 g L
        unit: 'G',
        mealCategory: 'LUNCH',
        dayDate: '2026-11-15',
      },
      '2026-11-15'
    );

    const journal = await mealSvc.getDailyJournal('2026-11-15');
    const dashboard = await dashSvc.getDailySummary('2026-11-15');

    // Cohérence stricte Dashboard <-> Journal
    expect(journal.dailyTotals.calories.total).toBe(525);
    expect(journal.dailyTotals.proteinG.total).toBe(66.1);
    expect(dashboard.journal.dailyTotals).toEqual(journal.dailyTotals);

    const lunchSection = journal.sections.find((s) => s.category === 'LUNCH');
    expect(lunchSection?.totals.calories.total).toBe(525);
    expect(lunchSection?.entries).toHaveLength(2);

    // 2. Modification quantité + déplacement de repas (LUNCH -> DINNER)
    await mealSvc.updateFoodEntry(entry1.entry.id, {
      quantity: 100, // 165 kcal, 31 g P
      unit: 'G',
      mealCategory: 'DINNER',
    });

    const afterEdit = await mealSvc.getDailyJournal('2026-11-15');
    expect(afterEdit.dailyTotals.calories.total).toBe(360); // 165 + 195
    expect(
      afterEdit.sections.find((s) => s.category === 'LUNCH')?.totals.calories.total
    ).toBe(195);
    expect(
      afterEdit.sections.find((s) => s.category === 'DINNER')?.totals.calories.total
    ).toBe(165);

    // 3. Modification après suppression de l'aliment source (foodId = null -> fallback snapshot)
    await foodSvc.deleteFood(rice.id);
    await mealSvc.updateFoodEntry(entry2.entry.id, {
      quantity: 300, // double -> 390 kcal
      unit: 'G',
    });
    const afterOrphanEdit = await mealSvc.getDailyJournal('2026-11-15');
    expect(
      afterOrphanEdit.sections.find((s) => s.category === 'LUNCH')?.totals.calories.total
    ).toBe(390);

    // 4. Isolation : User B ne peut ni modifier ni supprimer les entrées de User A
    const mealSvcB = createMealService(prisma, userBId);
    await expect(
      mealSvcB.updateFoodEntry(entry1.entry.id, { quantity: 500, unit: 'G' })
    ).rejects.toThrow(FoodEntryNotFoundError);
    expect(await mealSvcB.deleteFoodEntry(entry1.entry.id)).toBe(false);

    // 5. Suppression des entrées -> journée vide & repas vides nettoyés
    expect(await mealSvc.deleteFoodEntry(entry1.entry.id)).toBe(true);
    expect(await mealSvc.deleteFoodEntry(entry2.entry.id)).toBe(true);

    const emptyJournal = await mealSvc.getDailyJournal('2026-11-15');
    expect(emptyJournal.dailyTotals.entryCount).toBe(0);
    expect(emptyJournal.dailyTotals.calories.total).toBeNull();
    expect(
      await prisma.meal.count({
        where: { userId: userAId, dayDate: '2026-11-15' },
      })
    ).toBe(0);
  });

  it('respecte le fuseau horaire du profil et les objectifs personnalisés configurables', async () => {
    const goalsSvc = createGoalsService(prisma, userAId);
    const mealSvc = createMealService(prisma, userAId);
    const dashSvc = createDashboardService(prisma, userAId);

    const boundaryUtc = new Date('2026-11-29T23:30:00.000Z');

    // En America/New_York, cet instant correspond au 2026-11-29
    await goalsSvc.updateGoals({
      caloriesTarget: 2450,
      proteinTargetG: 165,
      carbsTargetG: 260,
      fatTargetG: 75,
      timezone: 'America/New_York',
    });

    const nyJournal = await mealSvc.getDailyJournal(undefined, boundaryUtc);
    expect(nyJournal.timezone).toBe('America/New_York');
    expect(nyJournal.todayDayDate).toBe('2026-11-29');
    expect(nyJournal.dayDate).toBe('2026-11-29');
    expect(nyJournal.goals.caloriesTarget).toBe(2450);

    // En Europe/Paris, ce même instant correspond au 2026-11-30
    await goalsSvc.updateGoals({
      caloriesTarget: 2300,
      proteinTargetG: 150,
      carbsTargetG: 240,
      fatTargetG: 70,
      timezone: 'Europe/Paris',
    });

    const parisDash = await dashSvc.getDailySummary(undefined, boundaryUtc);
    expect(parisDash.journal.timezone).toBe('Europe/Paris');
    expect(parisDash.journal.todayDayDate).toBe('2026-11-30');
    expect(parisDash.journal.goals.caloriesTarget).toBe(2300);
    expect(parisDash.journal.goals.proteinTargetG).toBe(150);
  });
});
