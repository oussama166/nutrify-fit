import {
  ExerciseType,
  FoodUnit,
  MealCategory,
  type PrismaClient,
} from '@/generated/prisma/client';
import { generateShortcutToken } from '@/lib/auth/shortcut-token';
import {
  toCanonicalWaterMl,
  toCanonicalWeightKg,
  type WaterUnitCode,
  type WeightUnitCode,
} from '@/lib/domain/biometrics';
import { getDayDateForInstant } from '@/lib/domain/date';
import {
  buildFoodEntrySnapshot,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import {
  computeEntryVolumeKg,
  summarizeWorkoutEntries,
  type ExerciseTypeCode,
} from '@/lib/domain/workout';
import { createDashboardService } from '@/lib/services/dashboard-service';
import { createGoalsService } from '@/lib/services/goals-service';
import type {
  CreateShortcutTokenInput,
  ShortcutFoodInput,
  ShortcutWaterInput,
  ShortcutWeightInput,
  ShortcutWorkoutInput,
} from '@/lib/validation/shortcut';

export class ShortcutServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = 'SHORTCUT_ERROR') {
    super(message);
    this.name = 'ShortcutServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface SerializedShortcutToken {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  status: 'active' | 'revoked' | 'expired';
}

const MEAL_DEFAULT_LABELS: Record<MealCategory, string> = {
  BREAKFAST: 'Petit-déjeuner',
  LUNCH: 'Déjeuner',
  DINNER: 'Dîner',
  SNACK: 'Collation',
};

function serializeToken(
  token: {
    id: string;
    name: string;
    tokenPrefix: string;
    lastUsedAt: Date | null;
    revokedAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
  },
  now: Date = new Date()
): SerializedShortcutToken {
  let status: 'active' | 'revoked' | 'expired' = 'active';
  if (token.revokedAt) {
    status = 'revoked';
  } else if (token.expiresAt && token.expiresAt.getTime() <= now.getTime()) {
    status = 'expired';
  }

  return {
    id: token.id,
    name: token.name,
    tokenPrefix: token.tokenPrefix,
    lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
    revokedAt: token.revokedAt?.toISOString() ?? null,
    expiresAt: token.expiresAt?.toISOString() ?? null,
    createdAt: token.createdAt.toISOString(),
    status,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

export function createShortcutService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    // =========================================================================
    // GESTION DES TOKENS (UTILISATEUR AUTHENTIFIÉ VIA /settings)
    // =========================================================================
    async listTokens(now: Date = new Date()): Promise<SerializedShortcutToken[]> {
      const rows = await prisma.shortcutToken.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          tokenPrefix: true,
          lastUsedAt: true,
          revokedAt: true,
          expiresAt: true,
          createdAt: true,
        },
      });
      return rows.map((row) => serializeToken(row, now));
    },

    async createToken(
      input: CreateShortcutTokenInput,
      now: Date = new Date()
    ): Promise<{ token: SerializedShortcutToken; rawToken: string }> {
      const generated = generateShortcutToken();
      const expiresAt =
        input.expiresInDays && input.expiresInDays > 0
          ? new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000)
          : null;

      const created = await prisma.shortcutToken.create({
        data: {
          userId,
          name: input.name.trim(),
          tokenPrefix: generated.tokenPrefix,
          tokenHash: generated.tokenHash,
          expiresAt,
        },
        select: {
          id: true,
          name: true,
          tokenPrefix: true,
          lastUsedAt: true,
          revokedAt: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      return {
        token: serializeToken(created, now),
        rawToken: generated.rawToken,
      };
    },

    async revokeToken(
      tokenId: string,
      now: Date = new Date()
    ): Promise<SerializedShortcutToken | null> {
      const existing = await prisma.shortcutToken.findFirst({
        where: { id: tokenId, userId },
        select: { id: true, revokedAt: true },
      });

      if (!existing) {
        return null;
      }

      const updated = await prisma.shortcutToken.update({
        where: { id: existing.id },
        data: { revokedAt: existing.revokedAt ?? now },
        select: {
          id: true,
          name: true,
          tokenPrefix: true,
          lastUsedAt: true,
          revokedAt: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      return serializeToken(updated, now);
    },

    // =========================================================================
    // ENDPOINT 1 : POST /api/v1/shortcut/water
    // =========================================================================
    async logWater(
      input: ShortcutWaterInput,
      idempotencyKey?: string,
      now: Date = new Date()
    ) {
      if (idempotencyKey) {
        const existing = await prisma.waterEntry.findUnique({
          where: {
            userId_idempotencyKey: { userId, idempotencyKey },
          },
        });
        if (existing) {
          return {
            duplicate: true,
            entry: {
              id: existing.id,
              amountMl: existing.amountMl,
              dayDate: existing.dayDate,
              loggedAt: existing.loggedAt.toISOString(),
              label: existing.label,
              idempotencyKey: existing.idempotencyKey,
            },
          };
        }
      }

      const goals = await goalsService.getGoals();
      const dayDate = input.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const amountMl = toCanonicalWaterMl(
        input.amount,
        input.unit as WaterUnitCode
      );

      try {
        const created = await prisma.waterEntry.create({
          data: {
            userId,
            amountMl,
            dayDate,
            loggedAt: now,
            label: input.label ?? 'Apple Shortcut',
            idempotencyKey: idempotencyKey ?? null,
          },
        });

        return {
          duplicate: false,
          entry: {
            id: created.id,
            amountMl: created.amountMl,
            dayDate: created.dayDate,
            loggedAt: created.loggedAt.toISOString(),
            label: created.label,
            idempotencyKey: created.idempotencyKey,
          },
        };
      } catch (error) {
        if (idempotencyKey && isUniqueConstraintError(error)) {
          const existing = await prisma.waterEntry.findUnique({
            where: {
              userId_idempotencyKey: { userId, idempotencyKey },
            },
          });
          if (existing) {
            return {
              duplicate: true,
              entry: {
                id: existing.id,
                amountMl: existing.amountMl,
                dayDate: existing.dayDate,
                loggedAt: existing.loggedAt.toISOString(),
                label: existing.label,
                idempotencyKey: existing.idempotencyKey,
              },
            };
          }
        }
        throw error;
      }
    },

    // =========================================================================
    // ENDPOINT 2 : POST /api/v1/shortcut/weight
    // =========================================================================
    async logWeight(
      input: ShortcutWeightInput,
      idempotencyKey?: string,
      now: Date = new Date()
    ) {
      if (idempotencyKey) {
        const existing = await prisma.weightEntry.findUnique({
          where: {
            userId_idempotencyKey: { userId, idempotencyKey },
          },
        });
        if (existing) {
          return {
            duplicate: true,
            entry: {
              id: existing.id,
              weightKg: existing.weightKg,
              inputUnit: existing.inputUnit,
              dayDate: existing.dayDate,
              measuredAt: existing.measuredAt.toISOString(),
              notes: existing.notes,
              idempotencyKey: existing.idempotencyKey,
            },
          };
        }
      }

      const goals = await goalsService.getGoals();
      const dayDate = input.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const weightKg = toCanonicalWeightKg(
        input.weight,
        input.unit as WeightUnitCode
      );

      try {
        const created = await prisma.weightEntry.create({
          data: {
            userId,
            weightKg,
            inputUnit: input.unit,
            dayDate,
            measuredAt: now,
            notes: input.notes ?? null,
            idempotencyKey: idempotencyKey ?? null,
          },
        });

        return {
          duplicate: false,
          entry: {
            id: created.id,
            weightKg: created.weightKg,
            inputUnit: created.inputUnit,
            dayDate: created.dayDate,
            measuredAt: created.measuredAt.toISOString(),
            notes: created.notes,
            idempotencyKey: created.idempotencyKey,
          },
        };
      } catch (error) {
        if (idempotencyKey && isUniqueConstraintError(error)) {
          const existing = await prisma.weightEntry.findUnique({
            where: {
              userId_idempotencyKey: { userId, idempotencyKey },
            },
          });
          if (existing) {
            return {
              duplicate: true,
              entry: {
                id: existing.id,
                weightKg: existing.weightKg,
                inputUnit: existing.inputUnit,
                dayDate: existing.dayDate,
                measuredAt: existing.measuredAt.toISOString(),
                notes: existing.notes,
                idempotencyKey: existing.idempotencyKey,
              },
            };
          }
        }
        throw error;
      }
    },

    // =========================================================================
    // ENDPOINT 3 : POST /api/v1/shortcut/food
    // =========================================================================
    async logFood(
      input: ShortcutFoodInput,
      idempotencyKey?: string,
      now: Date = new Date()
    ) {
      if (idempotencyKey) {
        const existing = await prisma.foodEntry.findUnique({
          where: {
            userId_idempotencyKey: { userId, idempotencyKey },
          },
          include: { meal: { select: { id: true, dayDate: true, category: true } } },
        });
        if (existing) {
          return {
            duplicate: true,
            entry: {
              id: existing.id,
              mealId: existing.mealId,
              mealCategory: existing.meal.category,
              dayDate: existing.meal.dayDate,
              foodId: existing.foodId,
              foodName: existing.foodNameSnapshot,
              quantity: existing.quantity,
              unit: existing.unit,
              calories: existing.caloriesSnapshot,
              proteinG: existing.proteinGSnapshot,
              carbsG: existing.carbsGSnapshot,
              fatG: existing.fatGSnapshot,
              fiberG: existing.fiberGSnapshot,
              idempotencyKey: existing.idempotencyKey,
            },
          };
        }
      }

      const goals = await goalsService.getGoals();
      const dayDate = input.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const mealCategory = input.mealCategory as MealCategory;

      // Résolution d'un aliment du catalogue utilisateur (prioritaire et déterministe)
      let matchedFood = input.foodId
        ? await prisma.food.findFirst({
            where: { id: input.foodId, userId },
          })
        : null;

      if (input.foodId && !matchedFood) {
        throw new ShortcutServiceError(
          'Aliment introuvable dans votre catalogue personnel.',
          404,
          'FOOD_NOT_FOUND'
        );
      }

      if (!matchedFood && input.foodName) {
        const userFoods = await prisma.food.findMany({
          where: { userId },
          take: 250,
        });
        const target = input.foodName.trim().toLowerCase();
        matchedFood =
          userFoods.find((f) => f.name.trim().toLowerCase() === target) ?? null;
      }

      let snapshotData: {
        foodId: string | null;
        foodNameSnapshot: string;
        quantity: number;
        unit: FoodUnit;
        referenceQuantitySnapshot: number;
        referenceUnitSnapshot: FoodUnit;
        caloriesSnapshot: number | null;
        proteinGSnapshot: number | null;
        carbsGSnapshot: number | null;
        fatGSnapshot: number | null;
        fiberGSnapshot: number | null;
      };

      const hasManualMacros =
        input.calories !== undefined ||
        input.proteinG !== undefined ||
        input.carbsG !== undefined ||
        input.fatG !== undefined ||
        input.fiberG !== undefined;

      if (matchedFood && !hasManualMacros) {
        const snapshot = buildFoodEntrySnapshot(
          {
            name: matchedFood.name,
            referenceQuantity: matchedFood.referenceQuantity,
            referenceUnit: matchedFood.referenceUnit as FoodUnitCode,
            servingSize: matchedFood.servingSize,
            servingUnit: matchedFood.servingUnit as FoodUnitCode | null,
            calories: matchedFood.calories,
            proteinG: matchedFood.proteinG,
            carbsG: matchedFood.carbsG,
            fatG: matchedFood.fatG,
            fiberG: matchedFood.fiberG,
          },
          input.quantity,
          input.unit as FoodUnitCode
        );

        snapshotData = {
          foodId: matchedFood.id,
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
        };
      } else {
        // Saisie directe par nom : ne jamais inventer de calories ou de macros
        if (input.calories === undefined || input.calories === null) {
          throw new ShortcutServiceError(
            'Aliment absent de votre catalogue : fournissez explicitement "calories" (ou utilisez un "foodId" existant).',
            400,
            'NUTRITION_VALUES_REQUIRED'
          );
        }

        snapshotData = {
          foodId: matchedFood?.id ?? null,
          foodNameSnapshot: (input.foodName ?? matchedFood?.name ?? 'Aliment').trim(),
          quantity: input.quantity,
          unit: input.unit as FoodUnit,
          referenceQuantitySnapshot: input.quantity,
          referenceUnitSnapshot: input.unit as FoodUnit,
          caloriesSnapshot: Math.round(input.calories * 10) / 10,
          proteinGSnapshot:
            input.proteinG !== undefined && input.proteinG !== null
              ? Math.round(input.proteinG * 10) / 10
              : null,
          carbsGSnapshot:
            input.carbsG !== undefined && input.carbsG !== null
              ? Math.round(input.carbsG * 10) / 10
              : null,
          fatGSnapshot:
            input.fatG !== undefined && input.fatG !== null
              ? Math.round(input.fatG * 10) / 10
              : null,
          fiberGSnapshot:
            input.fiberG !== undefined && input.fiberG !== null
              ? Math.round(input.fiberG * 10) / 10
              : null,
        };
      }

      // Réutilise ou crée le repas du jour pour cette catégorie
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

      try {
        const created = await prisma.foodEntry.create({
          data: {
            userId,
            mealId: meal.id,
            ...snapshotData,
            idempotencyKey: idempotencyKey ?? null,
          },
        });

        return {
          duplicate: false,
          entry: {
            id: created.id,
            mealId: created.mealId,
            mealCategory: meal.category,
            dayDate: meal.dayDate,
            foodId: created.foodId,
            foodName: created.foodNameSnapshot,
            quantity: created.quantity,
            unit: created.unit,
            calories: created.caloriesSnapshot,
            proteinG: created.proteinGSnapshot,
            carbsG: created.carbsGSnapshot,
            fatG: created.fatGSnapshot,
            fiberG: created.fiberGSnapshot,
            idempotencyKey: created.idempotencyKey,
          },
        };
      } catch (error) {
        if (idempotencyKey && isUniqueConstraintError(error)) {
          const existing = await prisma.foodEntry.findUnique({
            where: {
              userId_idempotencyKey: { userId, idempotencyKey },
            },
            include: { meal: { select: { id: true, dayDate: true, category: true } } },
          });
          if (existing) {
            return {
              duplicate: true,
              entry: {
                id: existing.id,
                mealId: existing.mealId,
                mealCategory: existing.meal.category,
                dayDate: existing.meal.dayDate,
                foodId: existing.foodId,
                foodName: existing.foodNameSnapshot,
                quantity: existing.quantity,
                unit: existing.unit,
                calories: existing.caloriesSnapshot,
                proteinG: existing.proteinGSnapshot,
                carbsG: existing.carbsGSnapshot,
                fatG: existing.fatGSnapshot,
                fiberG: existing.fiberGSnapshot,
                idempotencyKey: existing.idempotencyKey,
              },
            };
          }
        }
        throw error;
      }
    },

    // =========================================================================
    // ENDPOINT 4 : POST /api/v1/shortcut/workout
    // =========================================================================
    async logWorkout(
      input: ShortcutWorkoutInput,
      idempotencyKey?: string,
      now: Date = new Date()
    ) {
      if (idempotencyKey) {
        const existing = await prisma.workout.findUnique({
          where: {
            userId_idempotencyKey: { userId, idempotencyKey },
          },
          include: { entries: { orderBy: { orderIndex: 'asc' } } },
        });
        if (existing) {
          const summary = summarizeWorkoutEntries(
            existing.entries.map((e) => ({
              exerciseType: e.exerciseType as ExerciseTypeCode,
              sets: e.sets,
              reps: e.reps,
              loadKg: e.loadKg,
              durationSec: e.durationSec,
              distanceKm: e.distanceKm,
            }))
          );
          return {
            duplicate: true,
            workout: {
              id: existing.id,
              title: existing.title,
              category: existing.category,
              dayDate: existing.dayDate,
              durationMin: existing.durationMin,
              notes: existing.notes,
              entryCount: existing.entries.length,
              summary,
              idempotencyKey: existing.idempotencyKey,
            },
          };
        }
      }

      const goals = await goalsService.getGoals();
      const dayDate = input.dayDate ?? getDayDateForInstant(now, goals.timezone);

      // Résout les exercices référencés en vérifiant l'appartenance à userId
      const resolvedEntries = [];
      for (let i = 0; i < input.entries.length; i += 1) {
        const entry = input.entries[i];
        let exerciseName = entry.exerciseName?.trim() ?? '';
        let exerciseId: string | null = null;
        let exerciseType = entry.exerciseType as ExerciseType;

        if (entry.exerciseId) {
          const found = await prisma.exercise.findFirst({
            where: { id: entry.exerciseId, userId },
          });
          if (!found) {
            throw new ShortcutServiceError(
              `Exercice introuvable dans votre bibliothèque (id=${entry.exerciseId}).`,
              404,
              'EXERCISE_NOT_FOUND'
            );
          }
          exerciseId = found.id;
          exerciseName = found.name;
          exerciseType = found.type;
        }

        resolvedEntries.push({
          userId,
          exerciseId,
          exerciseNameSnapshot: exerciseName || `Exercice ${i + 1}`,
          exerciseType,
          orderIndex: i,
          sets: entry.sets ?? null,
          reps: entry.reps ?? null,
          loadKg: entry.loadKg ?? null,
          durationSec: entry.durationSec ?? null,
          distanceKm: entry.distanceKm ?? null,
          notes: entry.notes ?? null,
        });
      }

      try {
        const created = await prisma.workout.create({
          data: {
            userId,
            title: input.title.trim(),
            category: input.category as ExerciseType,
            dayDate,
            startedAt: now,
            durationMin: input.durationMin ?? null,
            notes: input.notes ?? null,
            idempotencyKey: idempotencyKey ?? null,
            entries:
              resolvedEntries.length > 0
                ? { create: resolvedEntries }
                : undefined,
          },
          include: { entries: { orderBy: { orderIndex: 'asc' } } },
        });

        const summary = summarizeWorkoutEntries(
          created.entries.map((e) => ({
            exerciseType: e.exerciseType as ExerciseTypeCode,
            sets: e.sets,
            reps: e.reps,
            loadKg: e.loadKg,
            durationSec: e.durationSec,
            distanceKm: e.distanceKm,
          }))
        );

        return {
          duplicate: false,
          workout: {
            id: created.id,
            title: created.title,
            category: created.category,
            dayDate: created.dayDate,
            durationMin: created.durationMin,
            notes: created.notes,
            entryCount: created.entries.length,
            entries: created.entries.map((e) => ({
              id: e.id,
              name: e.exerciseNameSnapshot,
              type: e.exerciseType,
              sets: e.sets,
              reps: e.reps,
              loadKg: e.loadKg,
              durationSec: e.durationSec,
              distanceKm: e.distanceKm,
              volumeKg: computeEntryVolumeKg({
                exerciseType: e.exerciseType as ExerciseTypeCode,
                sets: e.sets,
                reps: e.reps,
                loadKg: e.loadKg,
              }),
            })),
            summary,
            idempotencyKey: created.idempotencyKey,
          },
        };
      } catch (error) {
        if (idempotencyKey && isUniqueConstraintError(error)) {
          const existing = await prisma.workout.findUnique({
            where: {
              userId_idempotencyKey: { userId, idempotencyKey },
            },
            include: { entries: { orderBy: { orderIndex: 'asc' } } },
          });
          if (existing) {
            const summary = summarizeWorkoutEntries(
              existing.entries.map((e) => ({
                exerciseType: e.exerciseType as ExerciseTypeCode,
                sets: e.sets,
                reps: e.reps,
                loadKg: e.loadKg,
                durationSec: e.durationSec,
                distanceKm: e.distanceKm,
              }))
            );
            return {
              duplicate: true,
              workout: {
                id: existing.id,
                title: existing.title,
                category: existing.category,
                dayDate: existing.dayDate,
                durationMin: existing.durationMin,
                notes: existing.notes,
                entryCount: existing.entries.length,
                summary,
                idempotencyKey: existing.idempotencyKey,
              },
            };
          }
        }
        throw error;
      }
    },

    // =========================================================================
    // ENDPOINT 5 : GET /api/v1/shortcut/today
    // =========================================================================
    async getTodaySummary(requestedDayDate?: string, now: Date = new Date()) {
      const dashboard = createDashboardService(prisma, userId);
      const summary = await dashboard.getDailySummary(requestedDayDate, now);

      const caloriesConsumed = summary.journal.dailyTotals.calories.total ?? 0;
      const caloriesTarget = summary.journal.goals.caloriesTarget;
      const caloriesRemaining = Math.max(
        0,
        Math.round(caloriesTarget - caloriesConsumed)
      );

      const waterPercentage =
        summary.water.targetMl > 0
          ? Math.round((summary.water.totalMl / summary.water.targetMl) * 100)
          : 0;

      return {
        dayDate: summary.journal.dayDate,
        timezone: summary.journal.timezone,
        calories: {
          consumed: caloriesConsumed,
          target: caloriesTarget,
          remaining: caloriesRemaining,
          hasUnknownEntries:
            summary.journal.dailyTotals.calories.missingCount > 0,
        },
        macros: {
          proteinG: summary.journal.dailyTotals.proteinG.total ?? 0,
          proteinTargetG: summary.journal.goals.proteinTargetG,
          carbsG: summary.journal.dailyTotals.carbsG.total ?? 0,
          carbsTargetG: summary.journal.goals.carbsTargetG,
          fatG: summary.journal.dailyTotals.fatG.total ?? 0,
          fatTargetG: summary.journal.goals.fatTargetG,
        },
        water: {
          totalMl: summary.water.totalMl,
          targetMl: summary.water.targetMl,
          percentage: waterPercentage,
          remainingMl: Math.max(0, summary.water.targetMl - summary.water.totalMl),
        },
        workout: {
          today: summary.workout.todayWorkout,
          weeklyCompleted: summary.workout.weeklyCompleted,
          weeklyTarget: summary.workout.weeklyTarget,
          burnedCaloriesEstimated: null,
        },
        weight: {
          latestKg: summary.weight.latestKg,
          latestDayDate: summary.weight.latestDayDate,
          targetKg: summary.weight.targetKg,
          deltaKg: summary.weight.deltaKg,
        },
      };
    },
  };
}
