import type {
  Food,
  FoodEntry,
  Meal,
  MealCategory,
  PrismaClient,
} from '@/generated/prisma/client';
import { createUserRepositories } from '@/lib/db/repositories';
import {
  LocalPrismaFoodSource,
  type FoodSearchQuery,
} from '@/lib/domain/food-source';
import {
  buildFoodEntrySnapshot,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import type {
  CreateFoodEntryPayload,
  CreateFoodPayload,
  UpdateFoodPayload,
} from '@/lib/validation/food';

const MEAL_CATEGORY_LABELS: Record<MealCategory, string> = {
  BREAKFAST: 'Petit-déjeuner',
  LUNCH: 'Déjeuner',
  DINNER: 'Dîner',
  SNACK: 'Collation',
};

export class FoodNotFoundError extends Error {
  readonly code = 'FOOD_NOT_FOUND';
  constructor() {
    super('Aliment introuvable.');
    this.name = 'FoodNotFoundError';
  }
}

export class MealNotFoundError extends Error {
  readonly code = 'MEAL_NOT_FOUND';
  constructor() {
    super('Repas introuvable.');
    this.name = 'MealNotFoundError';
  }
}

export interface LogFoodEntryResult {
  meal: Meal;
  entry: FoodEntry;
}

export function createFoodService(prisma: PrismaClient, userId: string) {
  const repos = createUserRepositories(prisma, userId);
  const localSource = new LocalPrismaFoodSource(prisma);

  return {
    sourceName: localSource.sourceName,

    listFoods(query?: FoodSearchQuery): Promise<Food[]> {
      return localSource.searchFoods(userId, query);
    },

    getFood(foodId: string): Promise<Food | null> {
      return localSource.getFoodById(userId, foodId);
    },

    createFood(payload: CreateFoodPayload): Promise<Food> {
      return repos.foods.create({
        name: payload.name,
        brand: payload.brand ?? null,
        category: payload.category ?? null,
        referenceQuantity: payload.referenceQuantity,
        referenceUnit: payload.referenceUnit,
        servingSize: payload.servingSize ?? null,
        servingUnit: payload.servingUnit ?? null,
        calories: payload.calories ?? null,
        proteinG: payload.proteinG ?? null,
        carbsG: payload.carbsG ?? null,
        fatG: payload.fatG ?? null,
        fiberG: payload.fiberG ?? null,
        isFavorite: payload.isFavorite ?? false,
        source: 'USER',
      });
    },

    /**
     * Met à jour un aliment du catalogue.
     * IMPORTANT : ne réécrit JAMAIS les snapshots des `FoodEntry` déjà enregistrées.
     */
    updateFood(foodId: string, payload: UpdateFoodPayload): Promise<Food | null> {
      return repos.foods.update(foodId, payload);
    },

    deleteFood(foodId: string): Promise<boolean> {
      return repos.foods.remove(foodId);
    },

    /**
     * Enregistre un aliment consommé dans un repas en calculant et figeant son snapshot
     * nutritionnel côté serveur.
     */
    async logFoodToMeal(
      payload: CreateFoodEntryPayload,
      defaultDayDate: string
    ): Promise<LogFoodEntryResult> {
      const food = await localSource.getFoodById(userId, payload.foodId);
      if (!food) {
        throw new FoodNotFoundError();
      }

      // Calcule et valide les conversions d'unités avant toute écriture DB
      const snapshot = buildFoodEntrySnapshot(
        {
          name: food.name,
          referenceQuantity: food.referenceQuantity,
          referenceUnit: food.referenceUnit as FoodUnitCode,
          servingSize: food.servingSize,
          servingUnit: food.servingUnit as FoodUnitCode | null,
          calories: food.calories,
          proteinG: food.proteinG,
          carbsG: food.carbsG,
          fatG: food.fatG,
          fiberG: food.fiberG,
        },
        payload.quantity,
        payload.unit
      );

      let meal: Meal | null = null;
      if (payload.mealId) {
        meal = await prisma.meal.findFirst({
          where: { id: payload.mealId, userId },
        });
        if (!meal) {
          throw new MealNotFoundError();
        }
      } else {
        const dayDate = payload.dayDate ?? defaultDayDate;
        const category = payload.mealCategory as MealCategory;

        meal = await prisma.meal.findFirst({
          where: { userId, dayDate, category },
          orderBy: { createdAt: 'asc' },
        });

        if (!meal) {
          meal = await prisma.meal.create({
            data: {
              userId,
              category,
              name: MEAL_CATEGORY_LABELS[category],
              dayDate,
              eatenAt: new Date(),
            },
          });
        }
      }

      const entry = await repos.meals.addEntry({
        mealId: meal.id,
        foodId: food.id,
        foodNameSnapshot: snapshot.foodNameSnapshot,
        quantity: snapshot.quantity,
        unit: snapshot.unit,
        referenceQuantitySnapshot: snapshot.referenceQuantitySnapshot,
        referenceUnitSnapshot: snapshot.referenceUnitSnapshot,
        caloriesSnapshot: snapshot.caloriesSnapshot,
        proteinGSnapshot: snapshot.proteinGSnapshot,
        carbsGSnapshot: snapshot.carbsGSnapshot,
        fatGSnapshot: snapshot.fatGSnapshot,
        fiberGSnapshot: snapshot.fiberGSnapshot,
        idempotencyKey: payload.idempotencyKey ?? null,
      });

      if (!entry) {
        throw new MealNotFoundError();
      }

      return { meal, entry };
    },
  };
}
