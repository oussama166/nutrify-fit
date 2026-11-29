import type {
  ExerciseType,
  FoodUnit,
  MealCategory,
  PrismaClient,
  WeightUnit,
} from '@/generated/prisma/client';

/**
 * Couche d'accès aux données strictement isolée par `userId`.
 * Chaque lecture, mise à jour ou suppression vérifie l'appartenance au propriétaire.
 */

export interface CreateFoodInput {
  name: string;
  brand?: string | null;
  category?: string | null;
  referenceQuantity?: number;
  referenceUnit?: FoodUnit;
  servingSize?: number | null;
  servingUnit?: FoodUnit | null;
  calories?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  fiberG?: number | null;
  isFavorite?: boolean;
  source?: string;
}

export interface CreateFoodEntryInput {
  mealId: string;
  foodId?: string | null;
  foodNameSnapshot: string;
  quantity: number;
  unit: FoodUnit;
  referenceQuantitySnapshot: number;
  referenceUnitSnapshot: FoodUnit;
  caloriesSnapshot?: number | null;
  proteinGSnapshot?: number | null;
  carbsGSnapshot?: number | null;
  fatGSnapshot?: number | null;
  fiberGSnapshot?: number | null;
  idempotencyKey?: string | null;
}

export interface CreateMealInput {
  category: MealCategory;
  name?: string | null;
  dayDate: string;
  eatenAt: Date;
  notes?: string | null;
}

export interface CreateExerciseInput {
  name: string;
  type: ExerciseType;
  muscleGroup?: string | null;
  defaultUnit?: string | null;
  notes?: string | null;
  isFavorite?: boolean;
}

export interface CreateWorkoutInput {
  title: string;
  category?: ExerciseType;
  dayDate: string;
  startedAt: Date;
  durationMin?: number | null;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface CreateWorkoutEntryInput {
  workoutId: string;
  exerciseId?: string | null;
  exerciseNameSnapshot: string;
  exerciseType: ExerciseType;
  orderIndex?: number;
  sets?: number | null;
  reps?: number | null;
  loadKg?: number | null;
  durationSec?: number | null;
  distanceKm?: number | null;
  notes?: string | null;
}

export interface CreateWaterEntryInput {
  amountMl: number;
  dayDate: string;
  loggedAt?: Date;
  label?: string | null;
  idempotencyKey?: string | null;
}

export interface CreateWeightEntryInput {
  weightKg: number;
  inputUnit?: WeightUnit;
  dayDate: string;
  measuredAt?: Date;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface CreateShortcutTokenInput {
  name: string;
  tokenPrefix: string;
  tokenHash: string;
  expiresAt?: Date | null;
}

export function createUserRepositories(prisma: PrismaClient, userId: string) {
  if (!userId) {
    throw new Error('userId est requis pour instancier les repositories.');
  }

  return {
    foods: {
      list(search?: string) {
        return prisma.food.findMany({
          where: {
            userId,
            ...(search
              ? {
                  name: {
                    contains: search,
                  },
                }
              : {}),
          },
          orderBy: [{ isFavorite: 'desc' }, { name: 'asc' }],
        });
      },

      getById(id: string) {
        return prisma.food.findFirst({
          where: { id, userId },
        });
      },

      create(data: CreateFoodInput) {
        return prisma.food.create({
          data: {
            ...data,
            userId,
          },
        });
      },

      async update(id: string, data: Partial<CreateFoodInput>) {
        const result = await prisma.food.updateMany({
          where: { id, userId },
          data,
        });
        if (result.count === 0) return null;
        return prisma.food.findFirst({ where: { id, userId } });
      },

      async remove(id: string) {
        const result = await prisma.food.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    meals: {
      listByDay(dayDate: string) {
        return prisma.meal.findMany({
          where: { userId, dayDate },
          include: { entries: { orderBy: { createdAt: 'asc' } } },
          orderBy: { eatenAt: 'asc' },
        });
      },

      getById(id: string) {
        return prisma.meal.findFirst({
          where: { id, userId },
          include: { entries: { orderBy: { createdAt: 'asc' } } },
        });
      },

      create(data: CreateMealInput) {
        return prisma.meal.create({
          data: {
            ...data,
            userId,
          },
          include: { entries: true },
        });
      },

      async addEntry(data: CreateFoodEntryInput) {
        const ownedMeal = await prisma.meal.findFirst({
          where: { id: data.mealId, userId },
          select: { id: true },
        });
        if (!ownedMeal) {
          return null;
        }
        if (data.foodId) {
          const ownedFood = await prisma.food.findFirst({
            where: { id: data.foodId, userId },
            select: { id: true },
          });
          if (!ownedFood) {
            return null;
          }
        }
        return prisma.foodEntry.create({
          data: {
            ...data,
            userId,
          },
        });
      },

      async removeEntry(entryId: string) {
        const result = await prisma.foodEntry.deleteMany({
          where: { id: entryId, userId },
        });
        return result.count > 0;
      },

      async remove(id: string) {
        const result = await prisma.meal.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    exercises: {
      list() {
        return prisma.exercise.findMany({
          where: { userId },
          orderBy: [{ isFavorite: 'desc' }, { name: 'asc' }],
        });
      },

      getById(id: string) {
        return prisma.exercise.findFirst({ where: { id, userId } });
      },

      create(data: CreateExerciseInput) {
        return prisma.exercise.create({
          data: { ...data, userId },
        });
      },

      async remove(id: string) {
        const result = await prisma.exercise.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    workouts: {
      listByDay(dayDate: string) {
        return prisma.workout.findMany({
          where: { userId, dayDate },
          include: { entries: { orderBy: { orderIndex: 'asc' } } },
          orderBy: { startedAt: 'desc' },
        });
      },

      getById(id: string) {
        return prisma.workout.findFirst({
          where: { id, userId },
          include: { entries: { orderBy: { orderIndex: 'asc' } } },
        });
      },

      create(data: CreateWorkoutInput) {
        return prisma.workout.create({
          data: { ...data, userId },
          include: { entries: true },
        });
      },

      async addEntry(data: CreateWorkoutEntryInput) {
        const ownedWorkout = await prisma.workout.findFirst({
          where: { id: data.workoutId, userId },
          select: { id: true },
        });
        if (!ownedWorkout) {
          return null;
        }
        return prisma.workoutEntry.create({
          data: { ...data, userId },
        });
      },

      async remove(id: string) {
        const result = await prisma.workout.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    water: {
      listByDay(dayDate: string) {
        return prisma.waterEntry.findMany({
          where: { userId, dayDate },
          orderBy: { loggedAt: 'desc' },
        });
      },

      create(data: CreateWaterEntryInput) {
        return prisma.waterEntry.create({
          data: { ...data, userId },
        });
      },

      async update(id: string, data: Partial<Pick<CreateWaterEntryInput, 'amountMl' | 'label'>>) {
        const result = await prisma.waterEntry.updateMany({
          where: { id, userId },
          data,
        });
        if (result.count === 0) return null;
        return prisma.waterEntry.findFirst({ where: { id, userId } });
      },

      async remove(id: string) {
        const result = await prisma.waterEntry.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    weight: {
      list() {
        return prisma.weightEntry.findMany({
          where: { userId },
          orderBy: { measuredAt: 'desc' },
        });
      },

      create(data: CreateWeightEntryInput) {
        return prisma.weightEntry.create({
          data: { ...data, userId },
        });
      },

      async remove(id: string) {
        const result = await prisma.weightEntry.deleteMany({
          where: { id, userId },
        });
        return result.count > 0;
      },
    },

    shortcutTokens: {
      list() {
        return prisma.shortcutToken.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            tokenPrefix: true,
            lastUsedAt: true,
            revokedAt: true,
            expiresAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        });
      },

      create(data: CreateShortcutTokenInput) {
        return prisma.shortcutToken.create({
          data: { ...data, userId },
        });
      },

      async revoke(id: string) {
        const result = await prisma.shortcutToken.updateMany({
          where: { id, userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return result.count > 0;
      },
    },
  };
}
