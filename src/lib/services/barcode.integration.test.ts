// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from './auth-service';
import {
  createBarcodeService,
  type BarcodeFetcher,
} from './barcode-service';

describe('Sprint 10 — BarcodeService (Open Food Facts mock, cache, snapshot serveur & isolation)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint10-'));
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
      name: 'Scanner A',
      email: 'scan-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'Scanner B',
      email: 'scan-b@nutrifit.test',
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

  it('recherche sur Open Food Facts, met en cache, gère les données partielles et calcule le snapshot côté serveur', async () => {
    let fetchCalls = 0;
    const mockFetcher: BarcodeFetcher = async (url) => {
      fetchCalls += 1;
      if (url.includes('3017620422003')) {
        return new Response(
          JSON.stringify({
            status: 1,
            product: {
              code: '3017620422003',
              product_name_fr: 'Skyr Nature Bio',
              brands: 'Éleveurs Bio',
              serving_size: '150 g',
              nutriscore_grade: 'a',
              nutriments: {
                'energy-kcal_100g': 58,
                proteins_100g: 11,
                carbohydrates_100g: 3.5,
                fat_100g: 0,
                // fiber_100g volontairement absent -> doit rester null
              },
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('96385074')) {
        return new Response(JSON.stringify({ status: 0 }), { status: 404 });
      }
      return new Response('Service Unavailable', { status: 503 });
    };

    const svcA = createBarcodeService(prisma, userAId, mockFetcher);

    // 1er lookup -> appelle Open Food Facts (fetchCalls = 1)
    const r1 = await svcA.lookupBarcode('3017620422003');
    expect(r1.status).toBe('found');
    if (r1.status !== 'found') return;
    expect(r1.product.source).toBe('OPEN_FOOD_FACTS');
    expect(r1.product.fatG).toBe(0);
    expect(r1.product.fiberG).toBeNull();
    expect(r1.product.hasMissingNutrients).toBe(true);
    expect(fetchCalls).toBe(1);

    // 2e lookup -> sert depuis BarcodeCache sans nouvel appel HTTP (fetchCalls reste 1)
    const r2 = await svcA.lookupBarcode('3017620422003');
    expect(r2.status).toBe('found');
    if (r2.status !== 'found') return;
    expect(r2.product.source).toBe('OPEN_FOOD_FACTS_CACHE');
    expect(fetchCalls).toBe(1);

    // Confirmation côté serveur (150g => 87 kcal, 16.5g P, 5.3g G, 0g L, null fibres)
    const confirmed = await svcA.confirmScannedFood({
      barcode: r1.product.barcode,
      barcodeFormat: r1.product.barcodeFormat,
      externalSource: 'OPEN_FOOD_FACTS',
      externalSourceId: r1.product.externalId,
      nutriScore: r1.product.nutriScore,
      productName: r1.product.productName,
      brand: r1.product.brand,
      category: r1.product.category,
      referenceQuantity: 100,
      referenceUnit: 'G',
      servingSize: 150,
      servingUnit: 'G',
      calories: 58,
      proteinG: 11,
      carbsG: 3.5,
      fatG: 0,
      fiberG: null,
      quantity: 150,
      unit: 'G',
      mealCategory: 'BREAKFAST',
      dayDate: '2026-11-29',
      saveToCatalog: true,
      isFavorite: false,
    });

    expect(confirmed.entry.caloriesSnapshot).toBe(87);
    expect(confirmed.entry.proteinGSnapshot).toBe(16.5);
    expect(confirmed.entry.fatGSnapshot).toBe(0);
    expect(confirmed.entry.fiberGSnapshot).toBeNull();

    // 3e lookup pour User A -> provient directement de USER_CATALOG
    const r3 = await svcA.lookupBarcode('3017620422003');
    expect(r3.status).toBe('found');
    if (r3.status === 'found') {
      expect(r3.product.source).toBe('USER_CATALOG');
    }

    // Isolation : User B ne voit PAS l'aliment privé créé par User A
    const svcB = createBarcodeService(prisma, userBId, mockFetcher);
    expect(await svcB.listRecentScannedFoods()).toHaveLength(0);
    const rB = await svcB.lookupBarcode('3017620422003');
    expect(rB.status).toBe('found');
    if (rB.status === 'found') {
      expect(rB.product.source).toBe('OPEN_FOOD_FACTS_CACHE');
      expect(rB.product.foodId).toBeUndefined();
    }

    // Produit introuvable (404) & erreur distante (503)
    const notFound = await svcA.lookupBarcode('96385074');
    expect(notFound.status).toBe('not_found');

    const upstreamErr = await svcA.lookupBarcode('2099999000014');
    expect(upstreamErr.status).toBe('upstream_error');
  });
});
