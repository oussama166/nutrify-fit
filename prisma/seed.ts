import 'dotenv/config';
import {
  ExerciseType,
  FoodUnit,
  MealCategory,
  WeightUnit,
  WaterUnit,
  type PrismaClient,
} from '../src/generated/prisma/client';
import { createPrismaClient } from '../src/lib/db/prisma';
import { hashPassword } from '../src/lib/auth/password';

export const DEMO_USER_ID = 'demo-user-thomas';
export const DEMO_USER_EMAIL = 'demo@nutrifit.local';
export const DEMO_USER_PASSWORD = 'DemoNutriFit2026!';
export const DEMO_DAY_DATE = '2026-10-24';

/**
 * Seed de démonstration fictif, cohérent avec le Dashboard Sprint 1 et 100 % idempotent.
 * - Repas validés du jour : 520 + 780 + 380 = 1 680 kcal (115 g P, 180 g G, 48 g L)
 * - Hydratation du jour : 350 + 600 + 400 + 400 = 1 750 ml (objectif 2 500 ml)
 * - Entraînement : Push & Épaules Hypertrophie, 48 min, 4 exercices, 13 séries (aucune calorie brûlée inventée)
 * - Poids : historique 30 jours aboutissant à 74,2 kg (cible 72,0 kg)
 * - Identifiants démo locaux uniquement : demo@nutrifit.local / DemoNutriFit2026!
 */
export async function seedDatabase(prisma: PrismaClient) {
  const demoPasswordHash = await hashPassword(DEMO_USER_PASSWORD);

  const user = await prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    update: {
      email: DEMO_USER_EMAIL,
      name: 'Thomas Martin (Démo)',
      passwordHash: demoPasswordHash,
    },
    create: {
      id: DEMO_USER_ID,
      email: DEMO_USER_EMAIL,
      name: 'Thomas Martin (Démo)',
      passwordHash: demoPasswordHash,
    },
  });

  await prisma.profile.upsert({
    where: { userId: user.id },
    update: {
      timezone: 'Europe/Paris',
      weightUnit: WeightUnit.KG,
      waterUnit: WaterUnit.ML,
      heightCm: 178,
      dailyWaterTargetMl: 2500,
      targetWeightKg: 72.0,
      weeklyWorkoutTarget: 4,
    },
    create: {
      id: 'demo-profile-thomas',
      userId: user.id,
      timezone: 'Europe/Paris',
      weightUnit: WeightUnit.KG,
      waterUnit: WaterUnit.ML,
      heightCm: 178,
      dailyWaterTargetMl: 2500,
      targetWeightKg: 72.0,
      weeklyWorkoutTarget: 4,
    },
  });

  await prisma.nutritionGoal.upsert({
    where: { userId: user.id },
    update: {
      caloriesTarget: 2200,
      proteinTargetG: 140,
      carbsTargetG: 240,
      fatTargetG: 65,
      fiberTargetG: 30,
    },
    create: {
      id: 'demo-goal-thomas',
      userId: user.id,
      caloriesTarget: 2200,
      proteinTargetG: 140,
      carbsTargetG: 240,
      fatTargetG: 65,
      fiberTargetG: 30,
    },
  });

  // Catalogue alimentaire de démonstration (valeurs de référence explicites)
  const demoFoods = [
    {
      id: 'demo-food-oat-omelette',
      name: 'Omelette avoine & myrtilles (démo)',
      category: 'Petit-déjeuner',
      referenceQuantity: 1,
      referenceUnit: FoodUnit.PORTION,
      servingSize: 280,
      servingUnit: FoodUnit.G,
      calories: 520,
      proteinG: 34,
      carbsG: 62,
      fatG: 15,
      fiberG: 8,
      isFavorite: true,
      source: 'DEMO',
    },
    {
      id: 'demo-food-salmon-bowl',
      name: 'Bowl saumon sauvage, quinoa & avocat (démo)',
      category: 'Plat principal',
      referenceQuantity: 1,
      referenceUnit: FoodUnit.PORTION,
      servingSize: 420,
      servingUnit: FoodUnit.G,
      calories: 780,
      proteinG: 49,
      carbsG: 82,
      fatG: 24,
      fiberG: 11,
      isFavorite: true,
      source: 'DEMO',
    },
    {
      id: 'demo-food-whey-almonds',
      name: 'Shaker isolat whey, banane & amandes (démo)',
      category: 'Collation',
      referenceQuantity: 1,
      referenceUnit: FoodUnit.PORTION,
      servingSize: 165,
      servingUnit: FoodUnit.G,
      calories: 380,
      proteinG: 32,
      carbsG: 36,
      fatG: 9,
      fiberG: 4,
      isFavorite: true,
      source: 'DEMO',
    },
    {
      id: 'demo-food-chicken-veggies',
      name: 'Filet de poulet grillé, brocolis & patate douce (démo)',
      category: 'Plat principal',
      referenceQuantity: 100,
      referenceUnit: FoodUnit.G,
      calories: 120,
      proteinG: 9.5,
      carbsG: 13,
      fatG: 3.25,
      fiberG: 2.5,
      isFavorite: false,
      source: 'DEMO',
    },
  ];

  for (const food of demoFoods) {
    await prisma.food.upsert({
      where: { id: food.id },
      update: { ...food, userId: user.id },
      create: { ...food, userId: user.id },
    });
  }

  // Repas validés du jour (aucun total stocké sur Meal : recalculé depuis FoodEntry)
  const demoMeals = [
    {
      id: 'demo-meal-breakfast',
      category: MealCategory.BREAKFAST,
      name: 'Petit-déjeuner',
      dayDate: DEMO_DAY_DATE,
      eatenAt: new Date('2026-10-24T05:45:00.000Z'),
      entry: {
        id: 'demo-entry-breakfast',
        foodId: 'demo-food-oat-omelette',
        foodNameSnapshot: 'Omelette avoine & myrtilles (démo)',
        quantity: 1,
        unit: FoodUnit.PORTION,
        referenceQuantitySnapshot: 1,
        referenceUnitSnapshot: FoodUnit.PORTION,
        caloriesSnapshot: 520,
        proteinGSnapshot: 34,
        carbsGSnapshot: 62,
        fatGSnapshot: 15,
        fiberGSnapshot: 8,
      },
    },
    {
      id: 'demo-meal-lunch',
      category: MealCategory.LUNCH,
      name: 'Déjeuner',
      dayDate: DEMO_DAY_DATE,
      eatenAt: new Date('2026-10-24T10:30:00.000Z'),
      entry: {
        id: 'demo-entry-lunch',
        foodId: 'demo-food-salmon-bowl',
        foodNameSnapshot: 'Bowl saumon sauvage, quinoa & avocat (démo)',
        quantity: 1,
        unit: FoodUnit.PORTION,
        referenceQuantitySnapshot: 1,
        referenceUnitSnapshot: FoodUnit.PORTION,
        caloriesSnapshot: 780,
        proteinGSnapshot: 49,
        carbsGSnapshot: 82,
        fatGSnapshot: 24,
        fiberGSnapshot: 11,
      },
    },
    {
      id: 'demo-meal-snack',
      category: MealCategory.SNACK,
      name: 'Collation',
      dayDate: DEMO_DAY_DATE,
      eatenAt: new Date('2026-10-24T14:15:00.000Z'),
      entry: {
        id: 'demo-entry-snack',
        foodId: 'demo-food-whey-almonds',
        foodNameSnapshot: 'Shaker isolat whey, banane & amandes (démo)',
        quantity: 1,
        unit: FoodUnit.PORTION,
        referenceQuantitySnapshot: 1,
        referenceUnitSnapshot: FoodUnit.PORTION,
        caloriesSnapshot: 380,
        proteinGSnapshot: 32,
        carbsGSnapshot: 36,
        fatGSnapshot: 9,
        fiberGSnapshot: 4,
      },
    },
  ];

  for (const meal of demoMeals) {
    await prisma.meal.upsert({
      where: { id: meal.id },
      update: {
        userId: user.id,
        category: meal.category,
        name: meal.name,
        dayDate: meal.dayDate,
        eatenAt: meal.eatenAt,
      },
      create: {
        id: meal.id,
        userId: user.id,
        category: meal.category,
        name: meal.name,
        dayDate: meal.dayDate,
        eatenAt: meal.eatenAt,
      },
    });

    await prisma.foodEntry.upsert({
      where: { id: meal.entry.id },
      update: {
        ...meal.entry,
        userId: user.id,
        mealId: meal.id,
      },
      create: {
        ...meal.entry,
        userId: user.id,
        mealId: meal.id,
      },
    });
  }

  // Exercices & Séance Push & Épaules (13 séries au total, aucune calorie inventée)
  const demoExercises = [
    {
      id: 'demo-ex-bench',
      name: 'Développé couché',
      type: ExerciseType.STRENGTH,
      muscleGroup: 'Pectoraux',
      defaultUnit: 'kg',
      isFavorite: true,
    },
    {
      id: 'demo-ex-ohp',
      name: 'Développé militaire',
      type: ExerciseType.STRENGTH,
      muscleGroup: 'Épaules',
      defaultUnit: 'kg',
      isFavorite: true,
    },
    {
      id: 'demo-ex-dips',
      name: 'Dips lestés',
      type: ExerciseType.STRENGTH,
      muscleGroup: 'Triceps / Pectoraux',
      defaultUnit: 'kg',
      isFavorite: false,
    },
    {
      id: 'demo-ex-lat-raise',
      name: 'Élévations latérales',
      type: ExerciseType.STRENGTH,
      muscleGroup: 'Épaules',
      defaultUnit: 'kg',
      isFavorite: false,
    },
  ];

  for (const exercise of demoExercises) {
    await prisma.exercise.upsert({
      where: { id: exercise.id },
      update: { ...exercise, userId: user.id },
      create: { ...exercise, userId: user.id },
    });
  }

  await prisma.workout.upsert({
    where: { id: 'demo-workout-push' },
    update: {
      userId: user.id,
      title: 'Push & Épaules Hypertrophie',
      category: ExerciseType.STRENGTH,
      dayDate: DEMO_DAY_DATE,
      startedAt: new Date('2026-10-24T06:27:00.000Z'),
      durationMin: 48,
      notes: 'Données de démonstration fictives',
    },
    create: {
      id: 'demo-workout-push',
      userId: user.id,
      title: 'Push & Épaules Hypertrophie',
      category: ExerciseType.STRENGTH,
      dayDate: DEMO_DAY_DATE,
      startedAt: new Date('2026-10-24T06:27:00.000Z'),
      durationMin: 48,
      notes: 'Données de démonstration fictives',
    },
  });

  const demoWorkoutEntries = [
    {
      id: 'demo-we-1',
      exerciseId: 'demo-ex-bench',
      exerciseNameSnapshot: 'Développé couché',
      exerciseType: ExerciseType.STRENGTH,
      orderIndex: 0,
      sets: 4,
      reps: 8,
      loadKg: 80,
    },
    {
      id: 'demo-we-2',
      exerciseId: 'demo-ex-ohp',
      exerciseNameSnapshot: 'Développé militaire',
      exerciseType: ExerciseType.STRENGTH,
      orderIndex: 1,
      sets: 3,
      reps: 10,
      loadKg: 45,
    },
    {
      id: 'demo-we-3',
      exerciseId: 'demo-ex-dips',
      exerciseNameSnapshot: 'Dips lestés',
      exerciseType: ExerciseType.STRENGTH,
      orderIndex: 2,
      sets: 3,
      reps: 12,
      loadKg: 10,
    },
    {
      id: 'demo-we-4',
      exerciseId: 'demo-ex-lat-raise',
      exerciseNameSnapshot: 'Élévations latérales',
      exerciseType: ExerciseType.STRENGTH,
      orderIndex: 3,
      sets: 3,
      reps: 15,
      loadKg: 12,
    },
  ];

  for (const entry of demoWorkoutEntries) {
    await prisma.workoutEntry.upsert({
      where: { id: entry.id },
      update: { ...entry, userId: user.id, workoutId: 'demo-workout-push' },
      create: { ...entry, userId: user.id, workoutId: 'demo-workout-push' },
    });
  }

  // Hydratation : 350 + 600 + 400 + 400 = 1 750 ml
  const demoWaterEntries = [
    {
      id: 'demo-water-1',
      amountMl: 350,
      dayDate: DEMO_DAY_DATE,
      loggedAt: new Date('2026-10-24T06:00:00.000Z'),
      label: 'Grand verre au réveil',
    },
    {
      id: 'demo-water-2',
      amountMl: 600,
      dayDate: DEMO_DAY_DATE,
      loggedAt: new Date('2026-10-24T08:00:00.000Z'),
      label: 'Gourde entraînement',
    },
    {
      id: 'demo-water-3',
      amountMl: 400,
      dayDate: DEMO_DAY_DATE,
      loggedAt: new Date('2026-10-24T11:10:00.000Z'),
      label: 'Eau minérale déjeuner',
    },
    {
      id: 'demo-water-4',
      amountMl: 400,
      dayDate: DEMO_DAY_DATE,
      loggedAt: new Date('2026-10-24T14:30:00.000Z'),
      label: 'Infusion menthe poivrée',
    },
  ];

  for (const water of demoWaterEntries) {
    await prisma.waterEntry.upsert({
      where: { id: water.id },
      update: { ...water, userId: user.id },
      create: { ...water, userId: user.id },
    });
  }

  // Pesées : tendance jusqu'à 74,2 kg
  const demoWeights = [
    { id: 'demo-weight-1', weightKg: 77.0, dayDate: '2026-09-26', measuredAt: new Date('2026-09-26T05:15:00.000Z') },
    { id: 'demo-weight-2', weightKg: 75.8, dayDate: '2026-10-08', measuredAt: new Date('2026-10-08T05:15:00.000Z') },
    { id: 'demo-weight-3', weightKg: 74.6, dayDate: '2026-10-17', measuredAt: new Date('2026-10-17T05:15:00.000Z') },
    { id: 'demo-weight-4', weightKg: 74.2, dayDate: DEMO_DAY_DATE, measuredAt: new Date('2026-10-24T05:15:00.000Z') },
  ];

  for (const weight of demoWeights) {
    await prisma.weightEntry.upsert({
      where: { id: weight.id },
      update: {
        userId: user.id,
        weightKg: weight.weightKg,
        inputUnit: WeightUnit.KG,
        dayDate: weight.dayDate,
        measuredAt: weight.measuredAt,
        notes: 'Pesée de démonstration',
      },
      create: {
        id: weight.id,
        userId: user.id,
        weightKg: weight.weightKg,
        inputUnit: WeightUnit.KG,
        dayDate: weight.dayDate,
        measuredAt: weight.measuredAt,
        notes: 'Pesée de démonstration',
      },
    });
  }

  return { userId: user.id };
}

// Exécution directe via `npm run db:seed` / `tsx prisma/seed.ts`
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].endsWith('seed.ts');

if (isDirectRun) {
  const prisma = createPrismaClient();
  seedDatabase(prisma)
    .then(({ userId }) => {
      console.log(`Seed démo NutriFit terminé avec succès (userId=${userId}).`);
    })
    .catch((err) => {
      console.error('Échec du seed NutriFit :', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
