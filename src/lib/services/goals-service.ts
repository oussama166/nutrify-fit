import type { PrismaClient } from '@/generated/prisma/client';
import { DEFAULT_TIMEZONE } from '@/lib/domain/date';
import type { UpdateGoalsPayload } from '@/lib/validation/goals';

export interface UserGoalsAndProfile {
  caloriesTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number | null;
  dailyWaterTargetMl: number;
  targetWeightKg: number | null;
  weeklyWorkoutTarget: number;
  timezone: string;
}

export const DEFAULT_USER_GOALS: UserGoalsAndProfile = {
  caloriesTarget: 2200,
  proteinTargetG: 140,
  carbsTargetG: 240,
  fatTargetG: 65,
  fiberTargetG: 30,
  dailyWaterTargetMl: 2500,
  targetWeightKg: null,
  weeklyWorkoutTarget: 4,
  timezone: DEFAULT_TIMEZONE,
};

export function createGoalsService(prisma: PrismaClient, userId: string) {
  return {
    async getGoals(): Promise<UserGoalsAndProfile> {
      const [goal, profile] = await Promise.all([
        prisma.nutritionGoal.findUnique({ where: { userId } }),
        prisma.profile.findUnique({ where: { userId } }),
      ]);

      return {
        caloriesTarget: goal?.caloriesTarget ?? DEFAULT_USER_GOALS.caloriesTarget,
        proteinTargetG: goal?.proteinTargetG ?? DEFAULT_USER_GOALS.proteinTargetG,
        carbsTargetG: goal?.carbsTargetG ?? DEFAULT_USER_GOALS.carbsTargetG,
        fatTargetG: goal?.fatTargetG ?? DEFAULT_USER_GOALS.fatTargetG,
        fiberTargetG: goal ? goal.fiberTargetG : DEFAULT_USER_GOALS.fiberTargetG,
        dailyWaterTargetMl:
          profile?.dailyWaterTargetMl ?? DEFAULT_USER_GOALS.dailyWaterTargetMl,
        targetWeightKg: profile?.targetWeightKg ?? null,
        weeklyWorkoutTarget:
          profile?.weeklyWorkoutTarget ?? DEFAULT_USER_GOALS.weeklyWorkoutTarget,
        timezone: profile?.timezone ?? DEFAULT_USER_GOALS.timezone,
      };
    },

    async updateGoals(payload: UpdateGoalsPayload): Promise<UserGoalsAndProfile> {
      const current = await this.getGoals();

      await prisma.$transaction([
        prisma.nutritionGoal.upsert({
          where: { userId },
          update: {
            caloriesTarget: payload.caloriesTarget,
            proteinTargetG: payload.proteinTargetG,
            carbsTargetG: payload.carbsTargetG,
            fatTargetG: payload.fatTargetG,
            fiberTargetG:
              payload.fiberTargetG !== undefined
                ? payload.fiberTargetG
                : current.fiberTargetG,
          },
          create: {
            userId,
            caloriesTarget: payload.caloriesTarget,
            proteinTargetG: payload.proteinTargetG,
            carbsTargetG: payload.carbsTargetG,
            fatTargetG: payload.fatTargetG,
            fiberTargetG:
              payload.fiberTargetG !== undefined
                ? payload.fiberTargetG
                : DEFAULT_USER_GOALS.fiberTargetG,
          },
        }),
        prisma.profile.upsert({
          where: { userId },
          update: {
            ...(payload.dailyWaterTargetMl !== undefined
              ? { dailyWaterTargetMl: payload.dailyWaterTargetMl }
              : {}),
            ...(payload.targetWeightKg !== undefined
              ? { targetWeightKg: payload.targetWeightKg }
              : {}),
            ...(payload.weeklyWorkoutTarget !== undefined
              ? { weeklyWorkoutTarget: payload.weeklyWorkoutTarget }
              : {}),
            ...(payload.timezone !== undefined
              ? { timezone: payload.timezone }
              : {}),
          },
          create: {
            userId,
            timezone: payload.timezone ?? current.timezone,
            dailyWaterTargetMl:
              payload.dailyWaterTargetMl ?? current.dailyWaterTargetMl,
            targetWeightKg:
              payload.targetWeightKg !== undefined
                ? payload.targetWeightKg
                : current.targetWeightKg,
            weeklyWorkoutTarget:
              payload.weeklyWorkoutTarget ?? current.weeklyWorkoutTarget,
          },
        }),
      ]);

      return this.getGoals();
    },
  };
}
