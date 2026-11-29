// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { IncompatibleUnitError } from '@/lib/domain/nutrition';
import { createFoodService } from './food-service';

describe('Sprint 3 — FoodService CRUD, recherche, favoris et immutabilité du snapshot', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-food-svc-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const userA = await prisma.user.create({
      data: { email: 'food-a@nutrifit.test', name: 'User A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'food-b@nutrifit.test', name: 'User B' },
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

  it('gère le CRUD complet, la recherche locale et le filtrage par favoris', async () => {
    const svc = createFoodService(prisma, userAId);

    const created = await svc.createFood({
      name: 'Skyr nature 0%',
      brand: 'Ferme Bio',
      category: 'Produits laitiers',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 57,
      proteinG: 10,
      carbsG: 4,
      fatG: 0,
      fiberG: null,
      isFavorite: false,
    });

    expect(created.fatG).toBe(0);
    expect(created.fiberG).toBeNull();

    // Recherche locale par nom ou marque
    const byBrand = await svc.listFoods({ search: 'Ferme Bio' });
    expect(byBrand).toHaveLength(1);
    expect(byBrand[0].id).toBe(created.id);

    // Favoris
    expect(await svc.listFoods({ favoritesOnly: true })).toHaveLength(0);
    const fav = await svc.updateFood(created.id, { isFavorite: true });
    expect(fav?.isFavorite).toBe(true);
    expect(await svc.listFoods({ favoritesOnly: true })).toHaveLength(1);

    // Isolation : User B ne voit pas l'aliment de User A
    const svcB = createFoodService(prisma, userBId);
    expect(await svcB.listFoods({ search: 'Skyr' })).toHaveLength(0);
    expect(await svcB.updateFood(created.id, { name: 'Piraté' })).toBeNull();
    expect(await svcB.deleteFood(created.id)).toBe(false);
  });

  it('préserve le snapshot historique d’un FoodEntry après modification puis suppression du Food', async () => {
    const svc = createFoodService(prisma, userAId);

    const oats = await svc.createFood({
      name: 'Flocons d’avoine complets',
      category: 'Céréales',
      referenceQuantity: 100,
      referenceUnit: 'G',
      servingSize: 50,
      servingUnit: 'G',
      calories: 368,
      proteinG: 13.5,
      carbsG: 58.7,
      fatG: 7.0,
      fiberG: 10,
      isFavorite: true,
    });

    // 1. Consommation de 1 portion (= 50 g) au petit-déjeuner
    const logged = await svc.logFoodToMeal(
      {
        foodId: oats.id,
        quantity: 1,
        unit: 'PORTION',
        mealCategory: 'BREAKFAST',
        dayDate: '2026-11-10',
      },
      '2026-11-10'
    );

    expect(logged.entry.caloriesSnapshot).toBe(184);
    expect(logged.entry.proteinGSnapshot).toBe(6.8);
    expect(logged.entry.carbsGSnapshot).toBe(29.4);
    expect(logged.entry.fatGSnapshot).toBe(3.5);
    expect(logged.entry.foodNameSnapshot).toBe('Flocons d’avoine complets');

    // 2. Modification ultérieure de l'aliment dans le catalogue
    await svc.updateFood(oats.id, {
      name: 'Flocons modifiés',
      calories: 999,
      proteinG: 50,
    });

    // 3. L'entrée historique NE DOIT PAS avoir été altérée silencieusement
    const historicalAfterUpdate = await prisma.foodEntry.findUnique({
      where: { id: logged.entry.id },
    });
    expect(historicalAfterUpdate?.foodNameSnapshot).toBe(
      'Flocons d’avoine complets'
    );
    expect(historicalAfterUpdate?.caloriesSnapshot).toBe(184);
    expect(historicalAfterUpdate?.proteinGSnapshot).toBe(6.8);

    // 4. Suppression de l'aliment -> l'entrée historique reste intacte (foodId = null)
    expect(await svc.deleteFood(oats.id)).toBe(true);
    const historicalAfterDelete = await prisma.foodEntry.findUnique({
      where: { id: logged.entry.id },
    });
    expect(historicalAfterDelete).not.toBeNull();
    expect(historicalAfterDelete?.foodId).toBeNull();
    expect(historicalAfterDelete?.caloriesSnapshot).toBe(184);
  });

  it('rejette une unité incompatible lors de l’enregistrement dans un repas', async () => {
    const svc = createFoodService(prisma, userAId);

    const almondMilk = await svc.createFood({
      name: 'Lait d’amande sans sucre',
      referenceQuantity: 100,
      referenceUnit: 'ML',
      calories: 15,
      proteinG: 0.5,
      carbsG: 0,
      fatG: 1.2,
      fiberG: null,
      isFavorite: false,
    });

    await expect(
      svc.logFoodToMeal(
        {
          foodId: almondMilk.id,
          quantity: 100,
          unit: 'G', // Incompatible avec ML !
          mealCategory: 'SNACK',
          dayDate: '2026-11-10',
        },
        '2026-11-10'
      )
    ).rejects.toThrow(IncompatibleUnitError);
  });
});
