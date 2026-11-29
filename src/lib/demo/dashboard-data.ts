/**
 * Données de démonstration fictives et mathématiquement cohérentes (Sprint 1).
 * Seront remplacées par les données Prisma réelles aux Sprints 2 à 6.
 */

export interface DemoMeal {
  id: string;
  slot: 'Petit-déjeuner' | 'Déjeuner' | 'Collation' | 'Dîner';
  timeLabel: string;
  title: string;
  description: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  status: 'logged' | 'planned';
}

export interface DemoHydrationLog {
  id: string;
  label: string;
  amountMl: number;
  time: string;
}

export interface DemoWorkoutSummary {
  id: string;
  title: string;
  category: string;
  completedAt: string;
  durationMin: number;
  exerciseCount: number;
  totalSets: number;
  exercisesPreview: string;
  weeklyCompleted: number;
  weeklyTarget: number;
}

export interface DemoWeightSummary {
  latestKg: number;
  targetKg: number;
  startKg: number;
  deltaWeekKg: number;
  lastMeasuredLabel: string;
  trendPointsKg: number[];
}

export interface DemoDashboardData {
  isDemoData: true;
  userName: string;
  userFullName: string;
  dateLabel: string;
  streakDays: number;
  calorieTarget: number;
  macroTargets: {
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  meals: DemoMeal[];
  hydrationTargetMl: number;
  hydrationLogs: DemoHydrationLog[];
  workout: DemoWorkoutSummary;
  weight: DemoWeightSummary;
}

export const DEMO_DASHBOARD_DATA: DemoDashboardData = {
  isDemoData: true,
  userName: 'Thomas',
  userFullName: 'Thomas Martin',
  dateLabel: 'Mardi 24 Octobre',
  streakDays: 5,
  calorieTarget: 2200,
  macroTargets: {
    proteinG: 140,
    carbsG: 240,
    fatG: 65,
  },
  // Somme exacte des 3 repas validés :
  // Calories : 520 + 780 + 380 = 1 680 kcal (76 % de 2 200 kcal)
  // Protéines : 34 + 49 + 32 = 115 g (82 % de 140 g)
  // Glucides  : 62 + 82 + 36 = 180 g (75 % de 240 g)
  // Lipides   : 15 + 24 +  9 =  48 g (74 % de 65 g)
  meals: [
    {
      id: 'meal-breakfast',
      slot: 'Petit-déjeuner',
      timeLabel: '07:45',
      title: 'Omelette avoine & myrtilles',
      description: 'Omelette flocons d’avoine complets, myrtilles fraîches & graines de lin',
      calories: 520,
      proteinG: 34,
      carbsG: 62,
      fatG: 15,
      status: 'logged',
    },
    {
      id: 'meal-lunch',
      slot: 'Déjeuner',
      timeLabel: '12:30',
      title: 'Bowl saumon, quinoa & avocat',
      description: 'Saumon sauvage rôti, quinoa blanc, avocat & fèves edamame',
      calories: 780,
      proteinG: 49,
      carbsG: 82,
      fatG: 24,
      status: 'logged',
    },
    {
      id: 'meal-snack',
      slot: 'Collation',
      timeLabel: '16:15',
      title: 'Shaker protéiné & amandes',
      description: 'Isolat de whey, banane mûre & poignée d’amandes naturelles',
      calories: 380,
      proteinG: 32,
      carbsG: 36,
      fatG: 9,
      status: 'logged',
    },
    {
      id: 'meal-dinner',
      slot: 'Dîner',
      timeLabel: '20:00 (prévu)',
      title: 'Poulet grillé & légumes vapeur',
      description: 'Filet de poulet aux herbes, brocolis vapeur & patate douce',
      calories: 480,
      proteinG: 38,
      carbsG: 52,
      fatG: 13,
      status: 'planned',
    },
  ],
  // Somme exacte : 350 + 600 + 400 + 400 = 1 750 ml (70 % de 2 500 ml)
  hydrationTargetMl: 2500,
  hydrationLogs: [
    { id: 'w-1', label: 'Grand verre au réveil', amountMl: 350, time: '08:00' },
    { id: 'w-2', label: 'Gourde entraînement', amountMl: 600, time: '10:00' },
    { id: 'w-3', label: 'Eau minérale déjeuner', amountMl: 400, time: '13:10' },
    { id: 'w-4', label: 'Infusion menthe poivrée', amountMl: 400, time: '16:30' },
  ],
  // Aucune calorie brûlée inventée conformément aux règles produit
  workout: {
    id: 'wo-push-1',
    title: 'Push & Épaules Hypertrophie',
    category: 'Musculation',
    completedAt: '09:15',
    durationMin: 48,
    exerciseCount: 4,
    totalSets: 13,
    exercisesPreview: 'Développé couché, développé militaire, dips & élévations latérales',
    weeklyCompleted: 3,
    weeklyTarget: 4,
  },
  weight: {
    latestKg: 74.2,
    targetKg: 72.0,
    startKg: 77.0,
    deltaWeekKg: -0.4,
    lastMeasuredLabel: 'Ce matin, 07:15',
    trendPointsKg: [77.0, 76.5, 76.1, 75.8, 75.4, 74.9, 74.6, 74.2],
  },
};

export function summarizeLoggedMeals(meals: DemoMeal[]) {
  const logged = meals.filter((m) => m.status === 'logged');
  return {
    loggedCount: logged.length,
    totalCount: meals.length,
    calories: logged.reduce((sum, m) => sum + m.calories, 0),
    proteinG: logged.reduce((sum, m) => sum + m.proteinG, 0),
    carbsG: logged.reduce((sum, m) => sum + m.carbsG, 0),
    fatG: logged.reduce((sum, m) => sum + m.fatG, 0),
  };
}

export function summarizeHydration(logs: DemoHydrationLog[]) {
  return logs.reduce((sum, entry) => sum + entry.amountMl, 0);
}
