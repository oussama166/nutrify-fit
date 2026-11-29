import type { PrismaClient } from '@/generated/prisma/client';
import { shiftDayDate } from '@/lib/domain/date';
import {
  createMealService,
  type DailyMealJournal,
} from './meal-service';

export interface DashboardWaterSummary {
  totalMl: number;
  targetMl: number;
  entries: Array<{
    id: string;
    label: string;
    amountMl: number;
    time: string;
  }>;
}

export interface DashboardWorkoutSummary {
  todayWorkout: {
    id: string;
    title: string;
    category: string;
    durationMin: number | null;
    exerciseCount: number;
    totalSets: number;
    exercisesPreview: string;
  } | null;
  weeklyCompleted: number;
  weeklyTarget: number;
}

export interface DashboardWeightSummary {
  latestKg: number | null;
  latestDayDate: string | null;
  targetKg: number | null;
  deltaKg: number | null;
  trendPointsKg: number[];
}

export interface DynamicDashboardData {
  userName: string;
  journal: DailyMealJournal;
  water: DashboardWaterSummary;
  workout: DashboardWorkoutSummary;
  weight: DashboardWeightSummary;
}

function formatTimeInTimezone(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

export function createDashboardService(prisma: PrismaClient, userId: string) {
  const mealService = createMealService(prisma, userId);

  return {
    async getDailySummary(
      requestedDayDate?: string,
      now: Date = new Date()
    ): Promise<DynamicDashboardData> {
      const [user, journal] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        }),
        mealService.getDailyJournal(requestedDayDate, now),
      ]);

      const { dayDate, timezone, goals } = journal;
      const weekStartDayDate = shiftDayDate(dayDate, -6);

      const [waterEntries, todayWorkouts, weeklyWorkoutsCount, recentWeights] =
        await Promise.all([
          prisma.waterEntry.findMany({
            where: { userId, dayDate },
            orderBy: { loggedAt: 'desc' },
          }),
          prisma.workout.findMany({
            where: { userId, dayDate },
            include: { entries: { orderBy: { orderIndex: 'asc' } } },
            orderBy: { startedAt: 'desc' },
          }),
          prisma.workout.count({
            where: {
              userId,
              dayDate: {
                gte: weekStartDayDate,
                lte: dayDate,
              },
            },
          }),
          prisma.weightEntry.findMany({
            where: { userId, dayDate: { lte: dayDate } },
            orderBy: { measuredAt: 'desc' },
            take: 10,
          }),
        ]);

      const totalMl = waterEntries.reduce((sum, w) => sum + w.amountMl, 0);

      const firstWorkout = todayWorkouts[0] ?? null;
      const todayWorkout = firstWorkout
        ? {
            id: firstWorkout.id,
            title: firstWorkout.title,
            category: firstWorkout.category,
            durationMin: firstWorkout.durationMin,
            exerciseCount: firstWorkout.entries.length,
            totalSets: firstWorkout.entries.reduce(
              (sum, e) => sum + (e.sets ?? 0),
              0
            ),
            exercisesPreview: firstWorkout.entries
              .map((e) => e.exerciseNameSnapshot)
              .slice(0, 4)
              .join(', '),
          }
        : null;

      const latestWeight = recentWeights[0] ?? null;
      const previousWeight = recentWeights[1] ?? null;
      const deltaKg =
        latestWeight && previousWeight
          ? Math.round((latestWeight.weightKg - previousWeight.weightKg) * 10) /
            10
          : null;

      const trendPointsKg = [...recentWeights]
        .reverse()
        .map((w) => w.weightKg);

      const rawName = user?.name ?? 'Utilisateur';
      const firstName = rawName.split(' ')[0] || rawName;

      return {
        userName: firstName,
        journal,
        water: {
          totalMl,
          targetMl: goals.dailyWaterTargetMl,
          entries: waterEntries.map((w) => ({
            id: w.id,
            label: w.label ?? 'Prise d’eau',
            amountMl: w.amountMl,
            time: formatTimeInTimezone(w.loggedAt, timezone),
          })),
        },
        workout: {
          todayWorkout,
          weeklyCompleted: weeklyWorkoutsCount,
          weeklyTarget: goals.weeklyWorkoutTarget,
        },
        weight: {
          latestKg: latestWeight?.weightKg ?? null,
          latestDayDate: latestWeight?.dayDate ?? null,
          targetKg: goals.targetWeightKg,
          deltaKg,
          trendPointsKg,
        },
      };
    },
  };
}
