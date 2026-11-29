import type {
  FoodEntry,
  MealCategory,
  PrismaClient,
} from '@/generated/prisma/client';
import {
  aggregateNutritionSnapshots,
  buildFoodEntrySnapshot,
  convertQuantityToReferenceUnit,
  getCompatibleUnitsForFood,
  type FoodUnitCode,
  type NutritionTotals,
} from '@/lib/domain/nutrition';
import { getDayDateForInstant, isValidDayDate } from '@/lib/domain/date';
import { createGoalsService, type UserGoalsAndProfile } from './goals-service';
import type { UpdateFoodEntryPayload } from '@/lib/validation/meal';

export const MEAL_CATEGORY_ORDER: MealCategory[] = [
  'BREAKFAST',
  'LUNCH',
  'SNACK',
  'DINNER',
];

export const MEAL_CATEGORY_META: Record<
  MealCategory,
  { label: string; defaultTime: string; emptyPrompt: string }
> = {
  BREAKFAST: {
    label: 'Petit-déjeuner',
    defaultTime: '08:00',
    emptyPrompt: 'Aucun aliment enregistré pour le petit-déjeuner.',
  },
  LUNCH: {
    label: 'Déjeuner',
    defaultTime: '12:30',
    emptyPrompt: 'Aucun aliment enregistré pour le déjeuner.',
  },
  SNACK: {
    label: 'Collation',
    defaultTime: '16:30',
    emptyPrompt: 'Aucune collation enregistrée aujourd’hui.',
  },
  DINNER: {
    label: 'Dîner',
    defaultTime: '20:00',
    emptyPrompt: 'Le dîner n’a pas encore été saisi.',
  },
};

export interface SerializedFoodEntry {
  id: string;
  mealId: string;
  mealCategory: MealCategory;
  foodId: string | null;
  foodNameSnapshot: string;
  quantity: number;
  unit: FoodUnitCode;
  referenceQuantitySnapshot: number;
  referenceUnitSnapshot: FoodUnitCode;
  caloriesSnapshot: number | null;
  proteinGSnapshot: number | null;
  carbsGSnapshot: number | null;
  fatGSnapshot: number | null;
  fiberGSnapshot: number | null;
  compatibleUnits: FoodUnitCode[];
  createdAt: string;
}

export interface DailyMealSection {
  category: MealCategory;
  label: string;
  mealIds: string[];
  entries: SerializedFoodEntry[];
  totals: NutritionTotals;
}

export interface DailyMealJournal {
  dayDate: string;
  todayDayDate: string;
  timezone: string;
  goals: UserGoalsAndProfile;
  sections: DailyMealSection[];
  dailyTotals: NutritionTotals;
}

export class FoodEntryNotFoundError extends Error {
  readonly code = 'FOOD_ENTRY_NOT_FOUND';
  constructor() {
    super('Entrée alimentaire introuvable.');
    this.name = 'FoodEntryNotFoundError';
  }
}

export function createMealService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    async getDailyJournal(
      requestedDayDate?: string,
      now: Date = new Date()
    ): Promise<DailyMealJournal> {
      const goals = await goalsService.getGoals();
      const todayDayDate = getDayDateForInstant(now, goals.timezone);
      const dayDate =
        requestedDayDate && isValidDayDate(requestedDayDate)
          ? requestedDayDate
          : todayDayDate;

      const meals = await prisma.meal.findMany({
        where: { userId, dayDate },
        include: {
          entries: {
            include: {
              food: {
                select: {
                  referenceQuantity: true,
                  referenceUnit: true,
                  servingSize: true,
                  servingUnit: true,
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { eatenAt: 'asc' },
      });

      const sections: DailyMealSection[] = MEAL_CATEGORY_ORDER.map((category) => {
        const categoryMeals = meals.filter((m) => m.category === category);
        const serializedEntries: SerializedFoodEntry[] = categoryMeals.flatMap(
          (meal) =>
            meal.entries.map((entry) => {
              const refSource = entry.food
                ? {
                    referenceQuantity: entry.food.referenceQuantity,
                    referenceUnit: entry.food.referenceUnit as FoodUnitCode,
                    servingSize: entry.food.servingSize,
                    servingUnit: (entry.food.servingUnit as FoodUnitCode | null) ?? null,
                  }
                : {
                    referenceQuantity: entry.referenceQuantitySnapshot,
                    referenceUnit: entry.referenceUnitSnapshot as FoodUnitCode,
                    servingSize: null,
                    servingUnit: null,
                  };

              return {
                id: entry.id,
                mealId: meal.id,
                mealCategory: meal.category,
                foodId: entry.foodId,
                foodNameSnapshot: entry.foodNameSnapshot,
                quantity: entry.quantity,
                unit: entry.unit as FoodUnitCode,
                referenceQuantitySnapshot: entry.referenceQuantitySnapshot,
                referenceUnitSnapshot: entry.referenceUnitSnapshot as FoodUnitCode,
                caloriesSnapshot: entry.caloriesSnapshot,
                proteinGSnapshot: entry.proteinGSnapshot,
                carbsGSnapshot: entry.carbsGSnapshot,
                fatGSnapshot: entry.fatGSnapshot,
                fiberGSnapshot: entry.fiberGSnapshot,
                compatibleUnits: getCompatibleUnitsForFood(refSource),
                createdAt: entry.createdAt.toISOString(),
              };
            })
        );

        return {
          category,
          label: MEAL_CATEGORY_META[category].label,
          mealIds: categoryMeals.map((m) => m.id),
          entries: serializedEntries,
          totals: aggregateNutritionSnapshots(serializedEntries),
        };
      });

      const allEntries = sections.flatMap((s) => s.entries);

      return {
        dayDate,
        todayDayDate,
        timezone: goals.timezone,
        goals,
        sections,
        dailyTotals: aggregateNutritionSnapshots(allEntries),
      };
    },

    /**
     * Modifie la quantité, l'unité et/ou la catégorie de repas d'une entrée alimentaire
     * et recalcule son snapshot de manière déterministe côté serveur.
     */
    async updateFoodEntry(
      entryId: string,
      payload: UpdateFoodEntryPayload
    ): Promise<FoodEntry> {
      const existing = await prisma.foodEntry.findFirst({
        where: { id: entryId, userId },
        include: {
          meal: true,
          food: true,
        },
      });

      if (!existing) {
        throw new FoodEntryNotFoundError();
      }

      // Recalcul déterministe du snapshot :
      // - Si l'aliment source existe toujours, on utilise ses valeurs de référence + équivalences portion.
      // - S'il a été supprimé (foodId = null), on reconstruit les valeurs par référence à partir du snapshot figé.
      let snapshot;
      if (existing.food) {
        snapshot = buildFoodEntrySnapshot(
          {
            name: existing.foodNameSnapshot,
            referenceQuantity: existing.food.referenceQuantity,
            referenceUnit: existing.food.referenceUnit as FoodUnitCode,
            servingSize: existing.food.servingSize,
            servingUnit:
              (existing.food.servingUnit as FoodUnitCode | null) ?? null,
            calories: existing.food.calories,
            proteinG: existing.food.proteinG,
            carbsG: existing.food.carbsG,
            fatG: existing.food.fatG,
            fiberG: existing.food.fiberG,
          },
          payload.quantity,
          payload.unit
        );
      } else {
        const oldConverted = convertQuantityToReferenceUnit(
          existing.quantity,
          existing.unit as FoodUnitCode,
          {
            referenceQuantity: existing.referenceQuantitySnapshot,
            referenceUnit: existing.referenceUnitSnapshot as FoodUnitCode,
          }
        );
        const oldRatio = oldConverted / existing.referenceQuantitySnapshot;
        const backCalc = (snapVal: number | null) =>
          snapVal === null ? null : oldRatio > 0 ? snapVal / oldRatio : null;

        snapshot = buildFoodEntrySnapshot(
          {
            name: existing.foodNameSnapshot,
            referenceQuantity: existing.referenceQuantitySnapshot,
            referenceUnit: existing.referenceUnitSnapshot as FoodUnitCode,
            calories: backCalc(existing.caloriesSnapshot),
            proteinG: backCalc(existing.proteinGSnapshot),
            carbsG: backCalc(existing.carbsGSnapshot),
            fatG: backCalc(existing.fatGSnapshot),
            fiberG: backCalc(existing.fiberGSnapshot),
          },
          payload.quantity,
          payload.unit
        );
      }

      let targetMealId = existing.mealId;
      const oldMealId = existing.mealId;

      if (payload.mealCategory && payload.mealCategory !== existing.meal.category) {
        let targetMeal = await prisma.meal.findFirst({
          where: {
            userId,
            dayDate: existing.meal.dayDate,
            category: payload.mealCategory,
          },
          orderBy: { createdAt: 'asc' },
        });

        if (!targetMeal) {
          targetMeal = await prisma.meal.create({
            data: {
              userId,
              category: payload.mealCategory,
              name: MEAL_CATEGORY_META[payload.mealCategory].label,
              dayDate: existing.meal.dayDate,
              eatenAt: existing.meal.eatenAt,
            },
          });
        }
        targetMealId = targetMeal.id;
      }

      const updated = await prisma.foodEntry.update({
        where: { id: existing.id },
        data: {
          mealId: targetMealId,
          quantity: snapshot.quantity,
          unit: snapshot.unit,
          referenceQuantitySnapshot: snapshot.referenceQuantitySnapshot,
          referenceUnitSnapshot: snapshot.referenceUnitSnapshot,
          caloriesSnapshot: snapshot.caloriesSnapshot,
          proteinGSnapshot: snapshot.proteinGSnapshot,
          carbsGSnapshot: snapshot.carbsGSnapshot,
          fatGSnapshot: snapshot.fatGSnapshot,
          fiberGSnapshot: snapshot.fiberGSnapshot,
        },
      });

      // Nettoie l'ancien repas s'il est devenu vide après déplacement
      if (targetMealId !== oldMealId) {
        const remainingInOld = await prisma.foodEntry.count({
          where: { mealId: oldMealId, userId },
        });
        if (remainingInOld === 0) {
          await prisma.meal.deleteMany({ where: { id: oldMealId, userId } });
        }
      }

      return updated;
    },

    async deleteFoodEntry(entryId: string): Promise<boolean> {
      const existing = await prisma.foodEntry.findFirst({
        where: { id: entryId, userId },
        select: { id: true, mealId: true },
      });

      if (!existing) {
        return false;
      }

      await prisma.foodEntry.delete({ where: { id: existing.id } });

      // Supprime le repas parent s'il n'a plus aucune entrée
      const remaining = await prisma.foodEntry.count({
        where: { mealId: existing.mealId, userId },
      });
      if (remaining === 0) {
        await prisma.meal.deleteMany({
          where: { id: existing.mealId, userId },
        });
      }

      return true;
    },

    async deleteMeal(mealId: string): Promise<boolean> {
      const result = await prisma.meal.deleteMany({
        where: { id: mealId, userId },
      });
      return result.count > 0;
    },
  };
}
