// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ExerciseType,
  FoodUnit,
  MealCategory,
  WeightUnit,
  type PrismaClient,
} from '@/generated/prisma/client';
import { createPrismaClient } from './prisma';
import { createUserRepositories } from './repositories';
import { getDatabaseEnv } from '@/lib/env';
import {
  DEMO_DAY_DATE,
  DEMO_USER_ID,
  seedDatabase,
} from '../../../prisma/seed';

describe('Sprint 2 — Base de données SQLite/libSQL, migrations, seed et isolation', () => {
  let tmpDir: string;
  let testDbPath: string;
  let testDbUrl: string;
  let prisma: PrismaClient;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-db-test-'));
    testDbPath = path.join(tmpDir, 'test.db');
    testDbUrl = `file:${testDbPath}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: testDbUrl,
      },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: testDbUrl });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('applique les migrations proprement sur une base SQLite vierge', () => {
    expect(fs.existsSync(testDbPath)).toBe(true);
  });

  it('exécute un seed reproductible (idempotent) et mathématiquement cohérent', async () => {
    await seedDatabase(prisma);
    const firstCounts = {
      users: await prisma.user.count(),
      foods: await prisma.food.count(),
      meals: await prisma.meal.count(),
      foodEntries: await prisma.foodEntry.count(),
      exercises: await prisma.exercise.count(),
      workouts: await prisma.workout.count(),
      workoutEntries: await prisma.workoutEntry.count(),
      waterEntries: await prisma.waterEntry.count(),
      weightEntries: await prisma.weightEntry.count(),
    };

    // Seconde exécution : doit produire exactement les mêmes compteurs sans doublons
    await seedDatabase(prisma);
    const secondCounts = {
      users: await prisma.user.count(),
      foods: await prisma.food.count(),
      meals: await prisma.meal.count(),
      foodEntries: await prisma.foodEntry.count(),
      exercises: await prisma.exercise.count(),
      workouts: await prisma.workout.count(),
      workoutEntries: await prisma.workoutEntry.count(),
      waterEntries: await prisma.waterEntry.count(),
      weightEntries: await prisma.weightEntry.count(),
    };

    expect(secondCounts).toEqual(firstCounts);
    expect(firstCounts.users).toBe(1);
    expect(firstCounts.meals).toBe(3);
    expect(firstCounts.foodEntries).toBe(3);
    expect(firstCounts.waterEntries).toBe(4);

    // Cohérence des totaux recalculés depuis FoodEntry (jamais stockés sur Meal)
    const demoRepo = createUserRepositories(prisma, DEMO_USER_ID);
    const meals = await demoRepo.meals.listByDay(DEMO_DAY_DATE);
    const allEntries = meals.flatMap((m) => m.entries);
    const totalCalories = allEntries.reduce((s, e) => s + (e.caloriesSnapshot ?? 0), 0);
    const totalProtein = allEntries.reduce((s, e) => s + (e.proteinGSnapshot ?? 0), 0);
    const totalCarbs = allEntries.reduce((s, e) => s + (e.carbsGSnapshot ?? 0), 0);
    const totalFat = allEntries.reduce((s, e) => s + (e.fatGSnapshot ?? 0), 0);

    expect(totalCalories).toBe(1680);
    expect(totalProtein).toBe(115);
    expect(totalCarbs).toBe(180);
    expect(totalFat).toBe(48);

    const water = await demoRepo.water.listByDay(DEMO_DAY_DATE);
    expect(water.reduce((s, w) => s + w.amountMl, 0)).toBe(1750);

    const workouts = await demoRepo.workouts.listByDay(DEMO_DAY_DATE);
    expect(workouts).toHaveLength(1);
    expect(workouts[0].entries).toHaveLength(4);
    expect(workouts[0].entries.reduce((s, e) => s + (e.sets ?? 0), 0)).toBe(13);
  });

  it('valide les opérations CRUD, les contraintes d’unicité, SetNull snapshot et Cascade', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'crud@nutrifit.test',
        name: 'Alice CRUD',
      },
    });
    const repo = createUserRepositories(prisma, user.id);

    // Contrainte d'unicité sur User.email
    await expect(
      prisma.user.create({
        data: { email: 'crud@nutrifit.test', name: 'Doublon' },
      })
    ).rejects.toThrow();

    // Aliment avec calories=0 vs proteinG=null (distinction zéro vs inconnu)
    const food = await repo.foods.create({
      name: 'Eau pétillante citron',
      referenceQuantity: 100,
      referenceUnit: FoodUnit.ML,
      calories: 0,
      proteinG: null,
      carbsG: 0,
      fatG: null,
    });
    expect(food.calories).toBe(0);
    expect(food.proteinG).toBeNull();

    // Update Food
    const updatedFood = await repo.foods.update(food.id, {
      name: 'Eau pétillante citron bio',
      isFavorite: true,
    });
    expect(updatedFood?.name).toBe('Eau pétillante citron bio');
    expect(updatedFood?.isFavorite).toBe(true);

    // Création Meal + FoodEntry snapshot
    const meal = await repo.meals.create({
      category: MealCategory.LUNCH,
      dayDate: '2026-11-01',
      eatenAt: new Date('2026-11-01T12:00:00.000Z'),
    });
    const entry = await repo.meals.addEntry({
      mealId: meal.id,
      foodId: food.id,
      foodNameSnapshot: 'Eau pétillante citron bio',
      quantity: 250,
      unit: FoodUnit.ML,
      referenceQuantitySnapshot: 100,
      referenceUnitSnapshot: FoodUnit.ML,
      caloriesSnapshot: 0,
      proteinGSnapshot: null,
      carbsGSnapshot: 0,
      fatGSnapshot: null,
    });
    expect(entry).not.toBeNull();

    // Suppression de Food -> FoodEntry historique est préservé (onDelete: SetNull)
    expect(await repo.foods.remove(food.id)).toBe(true);
    const persistedEntry = await prisma.foodEntry.findUnique({
      where: { id: entry!.id },
    });
    expect(persistedEntry).not.toBeNull();
    expect(persistedEntry?.foodId).toBeNull();
    expect(persistedEntry?.foodNameSnapshot).toBe('Eau pétillante citron bio');
    expect(persistedEntry?.caloriesSnapshot).toBe(0);
    expect(persistedEntry?.proteinGSnapshot).toBeNull();

    // Suppression de Meal -> FoodEntry supprimé en cascade (onDelete: Cascade)
    expect(await repo.meals.remove(meal.id)).toBe(true);
    const deletedEntry = await prisma.foodEntry.findUnique({
      where: { id: entry!.id },
    });
    expect(deletedEntry).toBeNull();

    // Contrainte d'unicité (userId, idempotencyKey) sur WaterEntry
    await repo.water.create({
      amountMl: 300,
      dayDate: '2026-11-01',
      idempotencyKey: 'shortcut-water-001',
    });
    await expect(
      repo.water.create({
        amountMl: 300,
        dayDate: '2026-11-01',
        idempotencyKey: 'shortcut-water-001',
      })
    ).rejects.toThrow();

    // CRUD Exercise, Workout, WorkoutEntry, WeightEntry, ShortcutToken
    const exercise = await repo.exercises.create({
      name: 'Course à pied',
      type: ExerciseType.CARDIO,
      defaultUnit: 'km',
    });
    const workout = await repo.workouts.create({
      title: 'Footing endurance',
      category: ExerciseType.CARDIO,
      dayDate: '2026-11-01',
      startedAt: new Date('2026-11-01T07:00:00.000Z'),
      durationMin: 35,
    });
    const woEntry = await repo.workouts.addEntry({
      workoutId: workout.id,
      exerciseId: exercise.id,
      exerciseNameSnapshot: exercise.name,
      exerciseType: ExerciseType.CARDIO,
      durationSec: 2100,
      distanceKm: 6.2,
    });
    expect(woEntry?.distanceKm).toBe(6.2);

    const weight = await repo.weight.create({
      weightKg: 73.5,
      inputUnit: WeightUnit.KG,
      dayDate: '2026-11-01',
    });
    expect(weight.weightKg).toBe(73.5);

    const token = await repo.shortcutTokens.create({
      name: 'iPhone Personnel',
      tokenPrefix: 'nf_test1',
      tokenHash: 'sha256-hash-unique-crud',
    });
    expect(await repo.shortcutTokens.revoke(token.id)).toBe(true);
    const tokens = await repo.shortcutTokens.list();
    expect(tokens[0].revokedAt).not.toBeNull();
  });

  it('garantit une isolation stricte des données entre Utilisateur A et Utilisateur B', async () => {
    const userA = await prisma.user.create({
      data: { email: 'user-a@nutrifit.test', name: 'Utilisateur A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'user-b@nutrifit.test', name: 'Utilisateur B' },
    });

    const repoA = createUserRepositories(prisma, userA.id);
    const repoB = createUserRepositories(prisma, userB.id);

    // User A crée ses ressources personnelles
    const foodA = await repoA.foods.create({
      name: 'Riz basmati A',
      calories: 350,
      proteinG: 8,
      carbsG: 78,
      fatG: 1,
    });
    const mealA = await repoA.meals.create({
      category: MealCategory.DINNER,
      dayDate: '2026-11-02',
      eatenAt: new Date('2026-11-02T19:30:00.000Z'),
    });
    const entryA = await repoA.meals.addEntry({
      mealId: mealA.id,
      foodId: foodA.id,
      foodNameSnapshot: foodA.name,
      quantity: 100,
      unit: FoodUnit.G,
      referenceQuantitySnapshot: 100,
      referenceUnitSnapshot: FoodUnit.G,
      caloriesSnapshot: 350,
      proteinGSnapshot: 8,
      carbsGSnapshot: 78,
      fatGSnapshot: 1,
    });
    const workoutA = await repoA.workouts.create({
      title: 'Séance privée A',
      dayDate: '2026-11-02',
      startedAt: new Date('2026-11-02T18:00:00.000Z'),
    });
    const waterA = await repoA.water.create({
      amountMl: 500,
      dayDate: '2026-11-02',
      idempotencyKey: 'shared-key-between-users',
    });
    const weightA = await repoA.weight.create({
      weightKg: 70.1,
      dayDate: '2026-11-02',
    });
    const tokenA = await repoA.shortcutTokens.create({
      name: 'Token A',
      tokenPrefix: 'nf_userA',
      tokenHash: 'sha256-token-user-a',
    });

    // User B ne voit aucune donnée de User A
    expect(await repoB.foods.list()).toHaveLength(0);
    expect(await repoB.foods.getById(foodA.id)).toBeNull();
    expect(await repoB.meals.listByDay('2026-11-02')).toHaveLength(0);
    expect(await repoB.meals.getById(mealA.id)).toBeNull();
    expect(await repoB.workouts.listByDay('2026-11-02')).toHaveLength(0);
    expect(await repoB.water.listByDay('2026-11-02')).toHaveLength(0);
    expect(await repoB.weight.list()).toHaveLength(0);
    expect(await repoB.shortcutTokens.list()).toHaveLength(0);

    // User B ne peut ni modifier ni supprimer ni injecter dans les ressources de User A
    expect(await repoB.foods.update(foodA.id, { name: 'Piraté' })).toBeNull();
    expect(await repoB.foods.remove(foodA.id)).toBe(false);
    expect(await repoB.meals.removeEntry(entryA!.id)).toBe(false);
    expect(await repoB.meals.remove(mealA.id)).toBe(false);
    expect(
      await repoB.meals.addEntry({
        mealId: mealA.id,
        foodNameSnapshot: 'Injection',
        quantity: 50,
        unit: FoodUnit.G,
        referenceQuantitySnapshot: 100,
        referenceUnitSnapshot: FoodUnit.G,
      })
    ).toBeNull();
    expect(
      await repoB.workouts.addEntry({
        workoutId: workoutA.id,
        exerciseNameSnapshot: 'Injection',
        exerciseType: ExerciseType.STRENGTH,
      })
    ).toBeNull();
    expect(await repoB.water.update(waterA.id, { amountMl: 9999 })).toBeNull();
    expect(await repoB.water.remove(waterA.id)).toBe(false);
    expect(await repoB.weight.remove(weightA.id)).toBe(false);
    expect(await repoB.shortcutTokens.revoke(tokenA.id)).toBe(false);

    // Le même idempotencyKey est autorisé pour User B sans collision avec User A
    const waterB = await repoB.water.create({
      amountMl: 250,
      dayDate: '2026-11-02',
      idempotencyKey: 'shared-key-between-users',
    });
    expect(waterB.userId).toBe(userB.id);

    // Vérifie que les données de User A sont totalement intactes
    const stillFoodA = await repoA.foods.getById(foodA.id);
    expect(stillFoodA?.name).toBe('Riz basmati A');
  });

  it('valide la configuration env SQLite locale vs Turso distante', () => {
    const prevUrl = process.env.DATABASE_URL;
    const prevToken = process.env.DATABASE_AUTH_TOKEN;

    try {
      process.env.DATABASE_URL = 'file:./dev.db';
      delete process.env.DATABASE_AUTH_TOKEN;
      expect(getDatabaseEnv()).toEqual({
        url: 'file:./dev.db',
        authToken: undefined,
        isRemoteTurso: false,
      });

      process.env.DATABASE_URL = 'libsql://nutrifit-prod.turso.io';
      delete process.env.DATABASE_AUTH_TOKEN;
      expect(() => getDatabaseEnv()).toThrow(/DATABASE_AUTH_TOKEN/);

      process.env.DATABASE_AUTH_TOKEN = 'test-token-value';
      expect(getDatabaseEnv()).toEqual({
        url: 'libsql://nutrifit-prod.turso.io',
        authToken: 'test-token-value',
        isRemoteTurso: true,
      });
    } finally {
      if (prevUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevUrl;
      if (prevToken === undefined) delete process.env.DATABASE_AUTH_TOKEN;
      else process.env.DATABASE_AUTH_TOKEN = prevToken;
    }
  });
});
