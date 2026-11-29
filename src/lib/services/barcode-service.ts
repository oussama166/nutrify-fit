import {
  FoodUnit,
  MealCategory,
  type PrismaClient,
} from '@/generated/prisma/client';
import {
  computeMissingNutrientFields,
  normalizeOpenFoodFactsProduct,
  parseBarcodeInput,
  type BarcodeFormatCode,
  type NormalizedScannedProduct,
  type OpenFoodFactsRawProduct,
} from '@/lib/domain/barcode';
import { getDayDateForInstant } from '@/lib/domain/date';
import {
  buildFoodEntrySnapshot,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import { createGoalsService } from '@/lib/services/goals-service';
import type { ConfirmScannedFoodPayload } from '@/lib/validation/barcode';

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours
const OFF_TIMEOUT_MS = 6000;

const OFF_FIELDS = [
  'code',
  'product_name',
  'product_name_fr',
  'generic_name',
  'generic_name_fr',
  'brands',
  'categories',
  'nutrition_data_per',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutriscore_grade',
  'image_front_small_url',
  'nutriments',
].join(',');

const MEAL_DEFAULT_LABELS: Record<MealCategory, string> = {
  BREAKFAST: 'Petit-déjeuner',
  LUNCH: 'Déjeuner',
  DINNER: 'Dîner',
  SNACK: 'Collation',
};

export type BarcodeLookupResult =
  | {
      status: 'found';
      barcode: string;
      format: BarcodeFormatCode;
      product: NormalizedScannedProduct;
    }
  | {
      status: 'not_found';
      barcode: string;
      format: BarcodeFormatCode;
      message: string;
    }
  | {
      status: 'upstream_error';
      barcode: string;
      format: BarcodeFormatCode;
      message: string;
    };

export interface RecentScannedFoodItem {
  id: string;
  name: string;
  brand: string | null;
  barcode: string;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  referenceQuantity: number;
  referenceUnit: FoodUnitCode;
  nutriScore: string | null;
}

export type BarcodeFetcher = (
  url: string,
  init?: RequestInit
) => Promise<Response>;

function parseNutriScoreOrNull(
  raw: string | null | undefined
): 'A' | 'B' | 'C' | 'D' | 'E' | null {
  if (!raw) return null;
  const u = raw.toUpperCase();
  if (u === 'A' || u === 'B' || u === 'C' || u === 'D' || u === 'E') {
    return u;
  }
  return null;
}

export function createBarcodeService(
  prisma: PrismaClient,
  userId: string,
  fetcher: BarcodeFetcher = fetch
) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    /**
     * Recherche hiérarchique déterministe d'un code-barres :
     * 1. Catalogue personnel de l'utilisateur (`Food` où `userId` + `barcode`)
     * 2. Cache serveur non expiré (`BarcodeCache`)
     * 3. API publique Open Food Facts v2 (timeout strict + mise en cache TTL 7j)
     *
     * Ne remplace JAMAIS un nutriment manquant par 0 et n'invente aucune valeur.
     */
    async lookupBarcode(
      rawCode: string,
      now: Date = new Date()
    ): Promise<BarcodeLookupResult> {
      const parsed = parseBarcodeInput(rawCode);

      // 1. Catalogue personnel de l'utilisateur (isolation stricte par userId)
      const userFood = await prisma.food.findFirst({
        where: {
          userId,
          barcode: { in: parsed.lookupCandidates },
        },
        orderBy: { updatedAt: 'desc' },
      });

      if (userFood) {
        const missingFields = computeMissingNutrientFields({
          calories: userFood.calories,
          proteinG: userFood.proteinG,
          carbsG: userFood.carbsG,
          fatG: userFood.fatG,
          fiberG: userFood.fiberG,
        });

        return {
          status: 'found',
          barcode: parsed.normalized,
          format: parsed.format,
          product: {
            barcode: userFood.barcode ?? parsed.normalized,
            barcodeFormat:
              (userFood.barcodeFormat as BarcodeFormatCode | null) ??
              parsed.format,
            source: 'USER_CATALOG',
            foodId: userFood.id,
            externalId: userFood.externalSourceId,
            productName: userFood.name,
            brand: userFood.brand,
            category: userFood.category,
            referenceQuantity: userFood.referenceQuantity,
            referenceUnit: userFood.referenceUnit as FoodUnitCode,
            servingSize: userFood.servingSize,
            servingUnit: (userFood.servingUnit as FoodUnitCode | null) ?? null,
            calories: userFood.calories,
            proteinG: userFood.proteinG,
            carbsG: userFood.carbsG,
            fatG: userFood.fatG,
            fiberG: userFood.fiberG,
            nutriScore: parseNutriScoreOrNull(userFood.nutriScore),
            imageUrl: null,
            missingFields,
            hasMissingNutrients: missingFields.length > 0,
          },
        };
      }

      // 2. Cache serveur partagé non expiré (aucune donnée personnelle)
      const cached = await prisma.barcodeCache.findFirst({
        where: {
          barcode: { in: parsed.lookupCandidates },
          expiresAt: { gt: now },
        },
      });

      if (cached) {
        const missingFields = computeMissingNutrientFields({
          calories: cached.calories,
          proteinG: cached.proteinG,
          carbsG: cached.carbsG,
          fatG: cached.fatG,
          fiberG: cached.fiberG,
        });

        return {
          status: 'found',
          barcode: parsed.normalized,
          format: parsed.format,
          product: {
            barcode: cached.barcode,
            barcodeFormat:
              (cached.barcodeFormat as BarcodeFormatCode) ?? parsed.format,
            source: 'OPEN_FOOD_FACTS_CACHE',
            externalId: cached.externalId,
            productName: cached.productName,
            brand: cached.brand,
            category: cached.category,
            referenceQuantity: cached.referenceQuantity,
            referenceUnit: cached.referenceUnit as FoodUnitCode,
            servingSize: cached.servingSize,
            servingUnit: (cached.servingUnit as FoodUnitCode | null) ?? null,
            calories: cached.calories,
            proteinG: cached.proteinG,
            carbsG: cached.carbsG,
            fatG: cached.fatG,
            fiberG: cached.fiberG,
            nutriScore: parseNutriScoreOrNull(cached.nutriScore),
            imageUrl: cached.imageUrl,
            missingFields,
            hasMissingNutrients: missingFields.length > 0,
          },
        };
      }

      // 3. Open Food Facts API v2 (option désactivable en test hors-ligne via env)
      if (process.env.BARCODE_DISABLE_EXTERNAL === '1') {
        return {
          status: 'not_found',
          barcode: parsed.normalized,
          format: parsed.format,
          message:
            'Produit introuvable dans votre catalogue local. Créez sa fiche manuellement ci-dessous.',
        };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), OFF_TIMEOUT_MS);

      try {
        const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(parsed.normalized)}.json?fields=${encodeURIComponent(OFF_FIELDS)}`;
        const response = await fetcher(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'NutriFit/1.0 (https://nutrify-fit.vercel.app)',
          },
          signal: controller.signal,
        });

        if (response.status === 404) {
          return {
            status: 'not_found',
            barcode: parsed.normalized,
            format: parsed.format,
            message:
              'Ce code-barres n’est pas répertorié dans votre catalogue ni sur Open Food Facts.',
          };
        }

        if (!response.ok) {
          return {
            status: 'upstream_error',
            barcode: parsed.normalized,
            format: parsed.format,
            message:
              'Open Food Facts est temporairement indisponible. Vous pouvez créer la fiche manuellement.',
          };
        }

        const data = (await response.json()) as {
          status?: number;
          product?: OpenFoodFactsRawProduct;
        };

        if (data.status !== 1 || !data.product) {
          return {
            status: 'not_found',
            barcode: parsed.normalized,
            format: parsed.format,
            message:
              'Ce code-barres n’est pas répertorié dans votre catalogue ni sur Open Food Facts.',
          };
        }

        const normalized = normalizeOpenFoodFactsProduct(
          data.product,
          parsed.normalized,
          parsed.format
        );

        if (!normalized) {
          return {
            status: 'not_found',
            barcode: parsed.normalized,
            format: parsed.format,
            message:
              'La fiche distante est incomplète (nom manquant). Créez l’aliment manuellement.',
          };
        }

        // Mise en cache serveur (TTL 7 jours)
        const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);
        await prisma.barcodeCache.upsert({
          where: { barcode: normalized.barcode },
          update: {
            barcodeFormat: normalized.barcodeFormat,
            source: 'OPEN_FOOD_FACTS',
            externalId: normalized.externalId ?? null,
            productName: normalized.productName,
            brand: normalized.brand,
            category: normalized.category,
            referenceQuantity: normalized.referenceQuantity,
            referenceUnit: normalized.referenceUnit as FoodUnit,
            servingSize: normalized.servingSize,
            servingUnit: (normalized.servingUnit as FoodUnit | null) ?? null,
            calories: normalized.calories,
            proteinG: normalized.proteinG,
            carbsG: normalized.carbsG,
            fatG: normalized.fatG,
            fiberG: normalized.fiberG,
            nutriScore: normalized.nutriScore,
            imageUrl: normalized.imageUrl,
            fetchedAt: now,
            expiresAt,
          },
          create: {
            barcode: normalized.barcode,
            barcodeFormat: normalized.barcodeFormat,
            source: 'OPEN_FOOD_FACTS',
            externalId: normalized.externalId ?? null,
            productName: normalized.productName,
            brand: normalized.brand,
            category: normalized.category,
            referenceQuantity: normalized.referenceQuantity,
            referenceUnit: normalized.referenceUnit as FoodUnit,
            servingSize: normalized.servingSize,
            servingUnit: (normalized.servingUnit as FoodUnit | null) ?? null,
            calories: normalized.calories,
            proteinG: normalized.proteinG,
            carbsG: normalized.carbsG,
            fatG: normalized.fatG,
            fiberG: normalized.fiberG,
            nutriScore: normalized.nutriScore,
            imageUrl: normalized.imageUrl,
            fetchedAt: now,
            expiresAt,
          },
        });

        return {
          status: 'found',
          barcode: parsed.normalized,
          format: parsed.format,
          product: normalized,
        };
      } catch {
        return {
          status: 'upstream_error',
          barcode: parsed.normalized,
          format: parsed.format,
          message:
            'Impossible de joindre Open Food Facts (délai dépassé ou réseau indisponible). Créez l’aliment manuellement.',
        };
      } finally {
        clearTimeout(timeout);
      }
    },

    /**
     * Liste les derniers aliments scannés (portant un `barcode`) appartenant à `userId`.
     */
    async listRecentScannedFoods(limit = 6): Promise<RecentScannedFoodItem[]> {
      const rows = await prisma.food.findMany({
        where: {
          userId,
          barcode: { not: null },
        },
        orderBy: { updatedAt: 'desc' },
        take: limit,
        select: {
          id: true,
          name: true,
          brand: true,
          barcode: true,
          calories: true,
          proteinG: true,
          carbsG: true,
          referenceQuantity: true,
          referenceUnit: true,
          nutriScore: true,
        },
      });

      return rows
        .filter((row): row is typeof row & { barcode: string } => Boolean(row.barcode))
        .map((row) => ({
          id: row.id,
          name: row.name,
          brand: row.brand,
          barcode: row.barcode,
          calories: row.calories,
          proteinG: row.proteinG,
          carbsG: row.carbsG,
          referenceQuantity: row.referenceQuantity,
          referenceUnit: row.referenceUnit as FoodUnitCode,
          nutriScore: row.nutriScore,
        }));
    },

    /**
     * Confirme l'ajout d'un produit scanné (ou créé manuellement suite à un scan) :
     * - Calcul nutritionnel 100 % déterministe côté serveur (`buildFoodEntrySnapshot`)
     * - Enregistrement optionnel dans le catalogue `Food` de l'utilisateur (scopé par `userId`)
     * - Création d'un `FoodEntry` avec snapshot immuable dans le repas choisi.
     */
    async confirmScannedFood(
      payload: ConfirmScannedFoodPayload,
      now: Date = new Date()
    ) {
      const parsed = parseBarcodeInput(payload.barcode);

      // Calcul déterministe côté serveur avant toute écriture DB
      const snapshot = buildFoodEntrySnapshot(
        {
          name: payload.productName.trim(),
          referenceQuantity: payload.referenceQuantity,
          referenceUnit: payload.referenceUnit as FoodUnitCode,
          servingSize: payload.servingSize ?? null,
          servingUnit: (payload.servingUnit as FoodUnitCode | null) ?? null,
          calories: payload.calories ?? null,
          proteinG: payload.proteinG ?? null,
          carbsG: payload.carbsG ?? null,
          fatG: payload.fatG ?? null,
          fiberG: payload.fiberG ?? null,
        },
        payload.quantity,
        payload.unit as FoodUnitCode
      );

      let foodId: string | null = null;
      if (payload.existingFoodId) {
        const owned = await prisma.food.findFirst({
          where: { id: payload.existingFoodId, userId },
          select: { id: true },
        });
        foodId = owned?.id ?? null;
      }

      if (!foodId && payload.saveToCatalog) {
        const existingByBarcode = await prisma.food.findFirst({
          where: { userId, barcode: parsed.normalized },
          select: { id: true },
        });

        if (existingByBarcode) {
          const updated = await prisma.food.update({
            where: { id: existingByBarcode.id },
            data: {
              name: payload.productName.trim(),
              brand: payload.brand ?? null,
              category: payload.category ?? null,
              barcode: parsed.normalized,
              barcodeFormat: payload.barcodeFormat ?? parsed.format,
              externalSource: payload.externalSource ?? null,
              externalSourceId: payload.externalSourceId ?? null,
              nutriScore: payload.nutriScore ?? null,
              referenceQuantity: payload.referenceQuantity,
              referenceUnit: payload.referenceUnit as FoodUnit,
              servingSize: payload.servingSize ?? null,
              servingUnit: (payload.servingUnit as FoodUnit | null) ?? null,
              calories: payload.calories ?? null,
              proteinG: payload.proteinG ?? null,
              carbsG: payload.carbsG ?? null,
              fatG: payload.fatG ?? null,
              fiberG: payload.fiberG ?? null,
              isFavorite: payload.isFavorite ?? false,
            },
            select: { id: true },
          });
          foodId = updated.id;
        } else {
          const createdFood = await prisma.food.create({
            data: {
              userId,
              name: payload.productName.trim(),
              brand: payload.brand ?? null,
              category: payload.category ?? null,
              barcode: parsed.normalized,
              barcodeFormat: payload.barcodeFormat ?? parsed.format,
              externalSource: payload.externalSource ?? null,
              externalSourceId: payload.externalSourceId ?? null,
              nutriScore: payload.nutriScore ?? null,
              referenceQuantity: payload.referenceQuantity,
              referenceUnit: payload.referenceUnit as FoodUnit,
              servingSize: payload.servingSize ?? null,
              servingUnit: (payload.servingUnit as FoodUnit | null) ?? null,
              calories: payload.calories ?? null,
              proteinG: payload.proteinG ?? null,
              carbsG: payload.carbsG ?? null,
              fatG: payload.fatG ?? null,
              fiberG: payload.fiberG ?? null,
              isFavorite: payload.isFavorite ?? false,
              source: payload.externalSource ? 'SCANNED' : 'USER',
            },
            select: { id: true },
          });
          foodId = createdFood.id;
        }
      }

      const goals = await goalsService.getGoals();
      const dayDate = payload.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const mealCategory = payload.mealCategory as MealCategory;

      let meal = await prisma.meal.findFirst({
        where: { userId, dayDate, category: mealCategory },
        orderBy: { eatenAt: 'asc' },
      });

      if (!meal) {
        meal = await prisma.meal.create({
          data: {
            userId,
            dayDate,
            category: mealCategory,
            name: MEAL_DEFAULT_LABELS[mealCategory],
            eatenAt: now,
          },
        });
      }

      const entry = await prisma.foodEntry.create({
        data: {
          userId,
          mealId: meal.id,
          foodId,
          foodNameSnapshot: snapshot.foodNameSnapshot,
          quantity: snapshot.quantity,
          unit: snapshot.unit as FoodUnit,
          referenceQuantitySnapshot: snapshot.referenceQuantitySnapshot,
          referenceUnitSnapshot: snapshot.referenceUnitSnapshot as FoodUnit,
          caloriesSnapshot: snapshot.caloriesSnapshot,
          proteinGSnapshot: snapshot.proteinGSnapshot,
          carbsGSnapshot: snapshot.carbsGSnapshot,
          fatGSnapshot: snapshot.fatGSnapshot,
          fiberGSnapshot: snapshot.fiberGSnapshot,
        },
      });

      return {
        foodId,
        mealId: meal.id,
        dayDate,
        mealCategory: meal.category,
        entry: {
          id: entry.id,
          foodNameSnapshot: entry.foodNameSnapshot,
          quantity: entry.quantity,
          unit: entry.unit,
          caloriesSnapshot: entry.caloriesSnapshot,
          proteinGSnapshot: entry.proteinGSnapshot,
          carbsGSnapshot: entry.carbsGSnapshot,
          fatGSnapshot: entry.fatGSnapshot,
          fiberGSnapshot: entry.fiberGSnapshot,
        },
      };
    },
  };
}
