// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from './auth-service';
import { createGoalsService } from './goals-service';
import { createOnboardingService } from './onboarding-service';

describe('Sprint 14 — OnboardingService (bilan, objectifs appliqués, pesée initiale, parcours & isolation)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint14-'));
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
      name: 'User A Bilan',
      email: 'bilan-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'User B Bilan',
      email: 'bilan-b@nutrifit.test',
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

  it('applique les objectifs calculés, enregistre la pesée initiale idempotente et crée le parcours 4 semaines', async () => {
    const svcA = createOnboardingService(prisma, userAId);
    const before = await svcA.getState();
    expect(before.onboardingCompleted).toBe(false);
    expect(before.diagnostic).toBeNull();

    const result = await svcA.saveAndApplyPlan(
      {
        biologicalSex: 'MALE',
        ageYears: 30,
        heightCm: 180,
        currentWeightKg: 82,
        targetWeightKg: 76,
        timezone: 'Europe/Paris',
        activityLevel: 'MODERATE',
        primaryGoal: 'CUT',
        experienceLevel: 'INTERMEDIATE',
        trainingPreference: 'COMBAT',
        equipmentAccess: 'COMBAT_CLUB',
        weeklySessions: 4,
        sessionDurationMin: 45,
        dietaryNotes: null,
        physicalConstraints: 'Genoux sensibles',
        createStarterJourney: true,
      },
      new Date('2026-12-04T10:00:00Z')
    );

    expect(result.diagnostic.dailyCaloriesTarget).toBe(2390);
    expect(result.createdJourneyId).not.toBeNull();

    // Objectifs mis à jour dans NutritionGoal & Profile
    const goalsA = await createGoalsService(prisma, userAId).getGoals();
    expect(goalsA.caloriesTarget).toBe(2390);
    expect(goalsA.proteinTargetG).toBe(result.diagnostic.proteinTargetG);
    expect(goalsA.dailyWaterTargetMl).toBe(result.diagnostic.dailyWaterTargetMl);
    expect(goalsA.targetWeightKg).toBe(76);
    expect(goalsA.weeklyWorkoutTarget).toBe(4);

    // Pesée initiale créée et idempotente si re-soumission le même jour
    const weightsBefore = await prisma.weightEntry.count({
      where: { userId: userAId },
    });
    expect(weightsBefore).toBe(1);

    await svcA.saveAndApplyPlan(
      {
        biologicalSex: 'MALE',
        ageYears: 30,
        heightCm: 180,
        currentWeightKg: 82,
        targetWeightKg: 76,
        timezone: 'Europe/Paris',
        activityLevel: 'MODERATE',
        primaryGoal: 'CUT',
        experienceLevel: 'INTERMEDIATE',
        trainingPreference: 'COMBAT',
        equipmentAccess: 'COMBAT_CLUB',
        weeklySessions: 4,
        sessionDurationMin: 45,
        dietaryNotes: null,
        physicalConstraints: 'Genoux sensibles',
        createStarterJourney: true,
      },
      new Date('2026-12-04T11:00:00Z')
    );

    const weightsAfter = await prisma.weightEntry.count({
      where: { userId: userAId },
    });
    expect(weightsAfter).toBe(1);

    // Isolation stricte : User B reste non complété
    const stateB = await createOnboardingService(prisma, userBId).getState();
    expect(stateB.onboardingCompleted).toBe(false);
    expect(stateB.diagnostic).toBeNull();
  });
});
