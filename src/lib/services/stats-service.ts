import type { PrismaClient } from '@/generated/prisma/client';
import {
  buildWaterDailySeries,
  computeWeightTrend,
  formatShortDateLabel,
  getPeriodDaysCount,
  getPeriodStartDayDate,
  round1,
  type WaterPeriodSummary,
  type WeightTrendSummary,
} from '@/lib/domain/biometrics';
import { getDayDateForInstant, shiftDayDate } from '@/lib/domain/date';
import {
  summarizeWorkoutEntries,
  type ExerciseTypeCode,
} from '@/lib/domain/workout';
import { createGoalsService } from './goals-service';

export type StatsRange = '7d' | '30d' | '90d';

export interface DailyNutritionPoint {
  dayDate: string;
  shortLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  hasEntries: boolean;
}

export interface DailyWorkoutPoint {
  dayDate: string;
  shortLabel: string;
  sessionCount: number;
  durationMin: number;
  volumeKg: number;
}

export interface StatsOverview {
  period: StatsRange;
  startDayDate: string;
  endDayDate: string;
  timezone: string;
  calorieTarget: number;
  dailyWaterTargetMl: number;
  targetWeightKg: number | null;
  weeklyWorkoutTarget: number;
  nutrition: {
    loggedDaysCount: number;
    avgCaloriesOnLoggedDays: number | null;
    avgProteinOnLoggedDays: number | null;
    series: DailyNutritionPoint[];
  };
  hydration: WaterPeriodSummary;
  weight: {
    trend: WeightTrendSummary;
    points: Array<{ dayDate: string; shortLabel: string; weightKg: number }>;
  };
  workouts: {
    totalSessions: number;
    totalDurationMin: number;
    totalVolumeKg: number;
    series: DailyWorkoutPoint[];
  };
}

export function createStatsService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    async getOverview(
      period: StatsRange = '30d',
      now: Date = new Date()
    ): Promise<StatsOverview> {
      const goals = await goalsService.getGoals();
      const endDayDate = getDayDateForInstant(now, goals.timezone);
      const periodDays = getPeriodDaysCount(period);
      const startDayDate = getPeriodStartDayDate(endDayDate, period);

      const [meals, waterRows, weightRowsAsc, workouts] = await Promise.all([
        prisma.meal.findMany({
          where: {
            userId,
            dayDate: { gte: startDayDate, lte: endDayDate },
          },
          include: { entries: true },
        }),
        prisma.waterEntry.findMany({
          where: {
            userId,
            dayDate: { gte: startDayDate, lte: endDayDate },
          },
          select: { dayDate: true, amountMl: true },
        }),
        prisma.weightEntry.findMany({
          where: {
            userId,
            dayDate: { gte: startDayDate, lte: endDayDate },
          },
          orderBy: [{ dayDate: 'asc' }, { measuredAt: 'asc' }],
        }),
        prisma.workout.findMany({
          where: {
            userId,
            dayDate: { gte: startDayDate, lte: endDayDate },
          },
          include: { entries: true },
        }),
      ]);

      // 1. Nutrition agrégée par dayDate (uniquement depuis les FoodEntry snapshots)
      const nutritionByDay = new Map<
        string,
        { calories: number; proteinG: number; carbsG: number; fatG: number; count: number }
      >();
      for (const meal of meals) {
        const prev = nutritionByDay.get(meal.dayDate) ?? {
          calories: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          count: 0,
        };
        for (const entry of meal.entries) {
          prev.calories += entry.caloriesSnapshot ?? 0;
          prev.proteinG += entry.proteinGSnapshot ?? 0;
          prev.carbsG += entry.carbsGSnapshot ?? 0;
          prev.fatG += entry.fatGSnapshot ?? 0;
          prev.count += 1;
        }
        nutritionByDay.set(meal.dayDate, prev);
      }

      const nutritionSeries: DailyNutritionPoint[] = [];
      let loggedNutritionDays = 0;
      let sumCalories = 0;
      let sumProtein = 0;

      for (let i = periodDays - 1; i >= 0; i -= 1) {
        const dayDate = shiftDayDate(endDayDate, -i);
        const agg = nutritionByDay.get(dayDate);
        const hasEntries = Boolean(agg && agg.count > 0);
        const calories = agg ? round1(agg.calories) : 0;
        const proteinG = agg ? round1(agg.proteinG) : 0;
        const carbsG = agg ? round1(agg.carbsG) : 0;
        const fatG = agg ? round1(agg.fatG) : 0;

        if (hasEntries) {
          loggedNutritionDays += 1;
          sumCalories += calories;
          sumProtein += proteinG;
        }

        nutritionSeries.push({
          dayDate,
          shortLabel: formatShortDateLabel(dayDate),
          calories,
          proteinG,
          carbsG,
          fatG,
          hasEntries,
        });
      }

      // 2. Hydratation agrégée par jour
      const hydration = buildWaterDailySeries(
        waterRows,
        endDayDate,
        periodDays,
        goals.dailyWaterTargetMl
      );

      // 3. Poids honnête (0, 1 ou >=2 mesures)
      const weightTrend = computeWeightTrend(weightRowsAsc);
      const weightPoints = weightRowsAsc.map((w) => ({
        dayDate: w.dayDate,
        shortLabel: formatShortDateLabel(w.dayDate),
        weightKg: w.weightKg,
      }));

      // 4. Activité sportive agrégée par jour (zéro calorie brûlée inventée)
      const workoutByDay = new Map<
        string,
        { sessionCount: number; durationMin: number; volumeKg: number }
      >();
      let totalDurationMin = 0;
      let totalVolumeKg = 0;

      for (const wo of workouts) {
        const summary = summarizeWorkoutEntries(
          wo.entries.map((e) => ({
            exerciseType: e.exerciseType as ExerciseTypeCode,
            sets: e.sets,
            reps: e.reps,
            loadKg: e.loadKg,
          }))
        );
        const vol = summary.totalVolumeKg ?? 0;
        const dur = wo.durationMin ?? 0;
        totalDurationMin += dur;
        totalVolumeKg += vol;

        const prev = workoutByDay.get(wo.dayDate) ?? {
          sessionCount: 0,
          durationMin: 0,
          volumeKg: 0,
        };
        prev.sessionCount += 1;
        prev.durationMin += dur;
        prev.volumeKg = round1(prev.volumeKg + vol);
        workoutByDay.set(wo.dayDate, prev);
      }

      const workoutSeries: DailyWorkoutPoint[] = [];
      for (let i = periodDays - 1; i >= 0; i -= 1) {
        const dayDate = shiftDayDate(endDayDate, -i);
        const agg = workoutByDay.get(dayDate);
        workoutSeries.push({
          dayDate,
          shortLabel: formatShortDateLabel(dayDate),
          sessionCount: agg?.sessionCount ?? 0,
          durationMin: agg?.durationMin ?? 0,
          volumeKg: agg?.volumeKg ?? 0,
        });
      }

      return {
        period,
        startDayDate,
        endDayDate,
        timezone: goals.timezone,
        calorieTarget: goals.caloriesTarget,
        dailyWaterTargetMl: goals.dailyWaterTargetMl,
        targetWeightKg: goals.targetWeightKg,
        weeklyWorkoutTarget: goals.weeklyWorkoutTarget,
        nutrition: {
          loggedDaysCount: loggedNutritionDays,
          avgCaloriesOnLoggedDays:
            loggedNutritionDays > 0
              ? Math.round(sumCalories / loggedNutritionDays)
              : null,
          avgProteinOnLoggedDays:
            loggedNutritionDays > 0
              ? round1(sumProtein / loggedNutritionDays)
              : null,
          series: nutritionSeries,
        },
        hydration,
        weight: {
          trend: weightTrend,
          points: weightPoints,
        },
        workouts: {
          totalSessions: workouts.length,
          totalDurationMin,
          totalVolumeKg: round1(totalVolumeKg),
          series: workoutSeries,
        },
      };
    },
  };
}
