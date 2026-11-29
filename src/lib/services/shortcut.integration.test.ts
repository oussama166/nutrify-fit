// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import {
  authenticateShortcutRequest,
  ShortcutAuthError,
} from '@/lib/auth/shortcut-token';
import { resetRateLimits } from '@/lib/auth/rate-limit';
import { createAuthService } from './auth-service';
import { createFoodService } from './food-service';
import {
  createShortcutService,
  ShortcutServiceError,
} from './shortcut-service';

describe('Sprint 8 — API Apple Shortcuts (tokens, idempotence, scoping et 5 opérations)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;
  let foodAId: string;
  let foodBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint8-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const auth = createAuthService(prisma);
    const userA = await auth.register({
      name: 'Alice Shortcuts',
      email: 'sc-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'Bob Shortcuts',
      email: 'sc-b@nutrifit.test',
      password: 'PasswordB2026!',
      goalPreset: 'cut',
      timezone: 'Europe/Paris',
    });
    userAId = userA.id;
    userBId = userB.id;

    const foodA = await createFoodService(prisma, userAId).createFood({
      name: 'Flocons d’avoine A',
      category: 'Petit-déjeuner',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 370,
      proteinG: 13,
      carbsG: 60,
      fatG: 7,
      fiberG: 10,
      isFavorite: true,
    });
    foodAId = foodA.id;

    const foodB = await createFoodService(prisma, userBId).createFood({
      name: 'Aliment privé B',
      category: 'Test',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 200,
      proteinG: 10,
      carbsG: 20,
      fatG: 5,
      fiberG: null,
      isFavorite: false,
    });
    foodBId = foodB.id;
  });

  afterAll(async () => {
    resetRateLimits();
    await prisma?.$disconnect();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('gère création, authentification Bearer, expiration, révocation et isolation des tokens', async () => {
    const svcA = createShortcutService(prisma, userAId);
    const svcB = createShortcutService(prisma, userBId);

    const { token: tokA, rawToken: rawA } = await svcA.createToken({
      name: 'iPhone Alice',
      expiresInDays: 30,
    });

    // listTokens n'expose jamais tokenHash ni rawToken
    const listA = await svcA.listTokens();
    expect(listA).toHaveLength(1);
    expect('tokenHash' in listA[0]).toBe(false);
    expect('rawToken' in listA[0]).toBe(false);

    // Authentification HTTP simulée réussie
    const okReq = new Request('http://localhost/api/v1/shortcut/today', {
      headers: { Authorization: `Bearer ${rawA}` },
    });
    const ctx = await authenticateShortcutRequest(okReq, prisma);
    expect(ctx.userId).toBe(userAId);
    expect(ctx.tokenId).toBe(tokA.id);

    // Token absent ou invalide rejeté (401)
    await expect(
      authenticateShortcutRequest(
        new Request('http://localhost/api/v1/shortcut/today'),
        prisma
      )
    ).rejects.toMatchObject({ status: 401, code: 'TOKEN_MISSING' });

    await expect(
      authenticateShortcutRequest(
        new Request('http://localhost/api/v1/shortcut/today', {
          headers: {
            Authorization: 'Bearer nf_sc_invalid_token_value_that_does_not_exist',
          },
        }),
        prisma
      )
    ).rejects.toMatchObject({ status: 401, code: 'TOKEN_INVALID' });

    // User B ne peut PAS révoquer le token de User A
    expect(await svcB.revokeToken(tokA.id)).toBeNull();

    // User A révoque son token -> 401 TOKEN_REVOKED immédiat
    const revoked = await svcA.revokeToken(tokA.id);
    expect(revoked?.status).toBe('revoked');

    await expect(
      authenticateShortcutRequest(okReq, prisma)
    ).rejects.toMatchObject({ status: 401, code: 'TOKEN_REVOKED' });

    // Token expiré -> 401 TOKEN_EXPIRED
    const pastNow = new Date('2025-01-01T00:00:00.000Z');
    const { rawToken: expiredRaw } = await svcA.createToken(
      { name: 'Ancien iPhone', expiresInDays: 1 },
      pastNow
    );
    const expiredReq = new Request('http://localhost/api/v1/shortcut/today', {
      headers: { Authorization: `Bearer ${expiredRaw}` },
    });
    await expect(
      authenticateShortcutRequest(expiredReq, prisma, new Date('2025-01-05T00:00:00.000Z'))
    ).rejects.toBeInstanceOf(ShortcutAuthError);
  });

  it('exécute water, weight, food, workout avec idempotence, isolation A/B et cohérence /today', async () => {
    const svcA = createShortcutService(prisma, userAId);
    const svcB = createShortcutService(prisma, userBId);
    const testDate = '2026-11-15';

    // 1. Water + idempotence (doublon évité)
    const w1 = await svcA.logWater(
      { amount: 500, unit: 'ML', dayDate: testDate, label: 'Gourde matin' },
      'idem-water-1'
    );
    expect(w1.duplicate).toBe(false);
    expect(w1.entry.amountMl).toBe(500);

    const w2 = await svcA.logWater(
      { amount: 500, unit: 'ML', dayDate: testDate, label: 'Gourde matin' },
      'idem-water-1'
    );
    expect(w2.duplicate).toBe(true);
    expect(w2.entry.id).toBe(w1.entry.id);

    // 2. Weight (conversion LB -> KG) + idempotence
    const wt1 = await svcA.logWeight(
      { weight: 160, unit: 'LB', dayDate: testDate, notes: 'Balance' },
      'idem-weight-1'
    );
    expect(wt1.duplicate).toBe(false);
    expect(wt1.entry.weightKg).toBeCloseTo(72.6, 1);

    const wt2 = await svcA.logWeight(
      { weight: 160, unit: 'LB', dayDate: testDate },
      'idem-weight-1'
    );
    expect(wt2.duplicate).toBe(true);
    expect(wt2.entry.id).toBe(wt1.entry.id);

    // 3. Food depuis catalogue A (50 g d'avoine => 185 kcal, 6.5g P) + idempotence
    const f1 = await svcA.logFood(
      {
        foodId: foodAId,
        quantity: 50,
        unit: 'G',
        mealCategory: 'BREAKFAST',
        dayDate: testDate,
      },
      'idem-food-1'
    );
    expect(f1.duplicate).toBe(false);
    expect(f1.entry.calories).toBe(185);
    expect(f1.entry.proteinG).toBe(6.5);

    const f1Dup = await svcA.logFood(
      {
        foodId: foodAId,
        quantity: 50,
        unit: 'G',
        mealCategory: 'BREAKFAST',
        dayDate: testDate,
      },
      'idem-food-1'
    );
    expect(f1Dup.duplicate).toBe(true);
    expect(f1Dup.entry.id).toBe(f1.entry.id);

    // Isolation : User A ne peut PAS loguer l'aliment privé de User B
    await expect(
      svcA.logFood({
        foodId: foodBId,
        quantity: 100,
        unit: 'G',
        mealCategory: 'LUNCH',
        dayDate: testDate,
      })
    ).rejects.toBeInstanceOf(ShortcutServiceError);

    // Saisie directe sans calories refusée (ne jamais inventer)
    await expect(
      svcA.logFood({
        foodName: 'Aliment inconnu',
        quantity: 1,
        unit: 'PORTION',
        mealCategory: 'SNACK',
        dayDate: testDate,
      })
    ).rejects.toMatchObject({ status: 400, code: 'NUTRITION_VALUES_REQUIRED' });

    // 4. Workout + idempotence (zéro calorie brûlée inventée)
    const wk1 = await svcA.logWorkout(
      {
        title: 'Footing Shortcut',
        category: 'CARDIO',
        dayDate: testDate,
        durationMin: 30,
        entries: [
          {
            exerciseName: 'Course extérieure',
            exerciseType: 'CARDIO',
            durationSec: 1800,
            distanceKm: 6,
          },
        ],
      },
      'idem-workout-1'
    );
    expect(wk1.duplicate).toBe(false);
    expect(wk1.workout.summary.totalDistanceKm).toBe(6);

    const wk2 = await svcA.logWorkout(
      {
        title: 'Footing Shortcut',
        category: 'CARDIO',
        dayDate: testDate,
        durationMin: 30,
        entries: [],
      },
      'idem-workout-1'
    );
    expect(wk2.duplicate).toBe(true);
    expect(wk2.workout.id).toBe(wk1.workout.id);

    // 5. GET /today reflète exactement les données A et 0 chez B
    const todayA = await svcA.getTodaySummary(testDate);
    expect(todayA.water.totalMl).toBe(500);
    expect(todayA.calories.consumed).toBe(185);
    expect(todayA.macros.proteinG).toBe(6.5);
    expect(todayA.workout.today?.title).toBe('Footing Shortcut');
    expect(todayA.workout.burnedCaloriesEstimated).toBeNull();
    expect(todayA.weight.latestKg).toBeCloseTo(72.6, 1);

    const todayB = await svcB.getTodaySummary(testDate);
    expect(todayB.water.totalMl).toBe(0);
    expect(todayB.calories.consumed).toBe(0);
    expect(todayB.workout.today).toBeNull();
    expect(todayB.weight.latestKg).toBeNull();
  });
});
