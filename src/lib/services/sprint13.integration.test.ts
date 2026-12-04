// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { createAuthService } from './auth-service';
import { createFoodService } from './food-service';
import { createWaterService } from './water-service';
import { createExportService } from './export-service';
import { createReminderService } from './reminder-service';
import { createAppleHealthService } from './apple-health-service';
import {
  createMealAssistantService,
  MealAssistantError,
} from './meal-assistant-service';

describe('Sprint 13 — Export sécurisé, Rappels, Import Apple Santé & Assistant repas IA (non-autoritaire)', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint13-'));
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
      name: 'User A Export',
      email: 'export-a@nutrifit.test',
      password: 'PasswordA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });
    const userB = await auth.register({
      name: 'User B Export',
      email: 'export-b@nutrifit.test',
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

  it('exporte JSON/CSV sans aucun secret et isole strictement User A et User B', async () => {
    await createWaterService(prisma, userAId).createEntry({
      amount: 500,
      unit: 'ML',
      dayDate: '2026-12-03',
      label: '=TEST_INJECTION',
    });

    const jsonA = await createExportService(prisma, userAId).exportJson();
    const rawJsonA = JSON.stringify(jsonA);
    expect(jsonA.user.email).toBe('export-a@nutrifit.test');
    expect(jsonA.waterEntries).toHaveLength(1);
    expect(rawJsonA).not.toContain('passwordHash');
    expect(rawJsonA).not.toContain('totpSecret');
    expect(rawJsonA).not.toContain('tokenHash');

    const csvA = await createExportService(prisma, userAId).exportCsv('water');
    expect(csvA.rowCount).toBe(1);
    expect(csvA.csv).toContain("'=TEST_INJECTION");

    // User B n'a aucune donnée de User A dans son export
    const jsonB = await createExportService(prisma, userBId).exportJson();
    expect(jsonB.waterEntries).toHaveLength(0);
  });

  it('persiste les rappels par utilisateur et génère un fichier .ics conforme', async () => {
    const svcA = createReminderService(prisma, userAId);
    const svcB = createReminderService(prisma, userBId);

    const saved = await svcA.saveReminders([
      {
        kind: 'WATER',
        enabled: true,
        timeOfDay: '11:00',
        daysOfWeek: [1, 2, 3, 4, 5],
        label: 'Pause eau',
      },
    ]);
    expect(saved.find((r) => r.kind === 'WATER')?.enabled).toBe(true);

    const { ics, activeCount } = await svcA.generateIcs(
      new Date('2026-12-04T09:00:00Z')
    );
    expect(activeCount).toBe(1);
    expect(ics).toContain('SUMMARY:NutriFit — Pause eau');

    // User B conserve ses rappels désactivés par défaut
    const listB = await svcB.listReminders();
    expect(listB.every((r) => !r.enabled)).toBe(true);
  });

  it('importe un extrait Apple Santé en aperçu puis de façon idempotente sans doublons', async () => {
    const xml = `
      <HealthData>
        <Record type="HKQuantityTypeIdentifierBodyMass" unit="kg" value="72.4" startDate="2026-12-03 07:15:00 +0100" />
        <Record type="HKQuantityTypeIdentifierDietaryWater" unit="mL" value="350" startDate="2026-12-03 09:00:00 +0100" />
      </HealthData>
    `;

    const ahSvc = createAppleHealthService(prisma, userAId);
    const preview = await ahSvc.importPayload(xml, { dryRun: true });
    expect(preview.detectedWeights).toBe(1);
    expect(preview.detectedWaters).toBe(1);
    expect(preview.importedWeights).toBe(0);

    const first = await ahSvc.importPayload(xml, { dryRun: false });
    expect(first.importedWeights).toBe(1);
    expect(first.importedWaters).toBe(1);
    expect(first.skippedDuplicates).toBe(0);

    // Second import identique -> 0 doublon créé !
    const second = await ahSvc.importPayload(xml, { dryRun: false });
    expect(second.importedWeights).toBe(0);
    expect(second.importedWaters).toBe(0);
    expect(second.skippedDuplicates).toBe(2);
  });

  it('utilise l’assistant repas uniquement pour matcher le catalogue et calcule les calories de façon déterministe', async () => {
    const foodSvc = createFoodService(prisma, userAId);
    const chicken = await foodSvc.createFood({
      name: 'Blanc de poulet',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 165,
      proteinG: 31,
      carbsG: 0,
      fatG: 3.6,
      isFavorite: false,
    });

    // Vérifie que seules la description + les noms/IDs du catalogue sont transmis au modèle (zéro PII)
    let capturedCatalogKeys: string[] = [];
    const mockExtractor = async (input: {
      description: string;
      catalog: Array<{ id: string; name: string }>;
    }) => {
      capturedCatalogKeys = input.catalog.map((c) => c.name);
      return [
        {
          query: 'blanc de poulet',
          matchedFoodId: chicken.id,
          quantity: 150,
          unit: 'G' as const,
        },
        {
          query: 'Trois œufs',
          matchedFoodId: null,
          quantity: 3,
          unit: 'UNIT' as const,
        },
        {
          query: 'un filet d’huile d’olive',
          matchedFoodId: null,
          quantity: 1,
          unit: 'TBSP' as const,
        },
        {
          query: 'fruit exotique imaginaire xyz',
          matchedFoodId: null,
          quantity: 1,
          unit: 'UNIT' as const,
        },
      ];
    };

    const assistant = createMealAssistantService(prisma, userAId, mockExtractor);
    const result = await assistant.suggestFromDescription(
      '150g de blanc de poulet, trois oeufs, huile d olive et un fruit inconnu'
    );

    expect(capturedCatalogKeys).toContain('Blanc de poulet');
    expect(result.suggestions).toHaveLength(4);
    // 1. Catalogue utilisateur : 165 * 1.5 = 247.5 kcal calculé de façon déterministe
    expect(result.suggestions[0].source).toBe('CATALOG');
    expect(result.suggestions[0].matchedFood?.id).toBe(chicken.id);
    expect(result.suggestions[0].previewCalories).toBe(247.5);
    expect(result.suggestions[0].previewProteinG).toBe(46.5);
    // 2. Table de référence CIQUAL (Œuf entier : 3 * 60g = 180g) -> calories + P/G/L calculés
    expect(result.suggestions[1].source).toBe('CIQUAL');
    expect(result.suggestions[1].ciqualReference?.name).toBe('Œuf entier');
    expect(result.suggestions[1].previewCalories).toBeGreaterThan(200);
    expect(result.suggestions[1].previewProteinG).toBeGreaterThan(20);
    expect(result.suggestions[1].previewFatG).toBeGreaterThan(15);
    // 3. Table de référence CIQUAL (Huile d'olive : 1 TBSP = 15 ml) -> lipides calculés
    expect(result.suggestions[2].source).toBe('CIQUAL');
    expect(result.suggestions[2].previewCalories).toBeGreaterThan(100);
    expect(result.suggestions[2].previewFatG).toBeGreaterThan(10);
    // 4. Aliment inconnu -> aucune calorie inventée !
    expect(result.suggestions[3].source).toBe('UNKNOWN');
    expect(result.suggestions[3].matchedFood).toBeNull();
    expect(result.suggestions[3].ciqualReference).toBeNull();
    expect(result.suggestions[3].previewCalories).toBeNull();

    // Sans clé Gemini configurée -> erreur 503 propre (l'app reste utilisable sans IA)
    const originalKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    try {
      const realAssistant = createMealAssistantService(prisma, userAId);
      await expect(
        realAssistant.suggestFromDescription('2 oeufs')
      ).rejects.toBeInstanceOf(MealAssistantError);
    } finally {
      if (originalKey !== undefined) {
        process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalKey;
      }
    }
  });
});
