import type { PrismaClient } from '@/generated/prisma/client';
import {
  buildCoachingDiagnostic,
  type ActivityLevelCode,
  type BiologicalSexCode,
  type DiagnosticProfileInput,
  type EquipmentAccessCode,
  type ExperienceLevelCode,
  type FullCoachingDiagnostic,
  type PrimaryGoalCode,
  type TrainingPreferenceCode,
} from '@/lib/domain/diagnostic';
import { getDayDateForInstant } from '@/lib/domain/date';
import { createChallengeService } from '@/lib/services/challenge-service';
import type { OnboardingDiagnosticPayload } from '@/lib/validation/onboarding';

export interface OnboardingState {
  onboardingCompleted: boolean;
  onboardingCompletedAt: string | null;
  timezone: string;
  initialValues: DiagnosticProfileInput;
  diagnostic: FullCoachingDiagnostic | null;
}

export function createOnboardingService(prisma: PrismaClient, userId: string) {
  return {
    async getState(): Promise<OnboardingState> {
      const [profile, latestWeight] = await Promise.all([
        prisma.profile.findUnique({ where: { userId } }),
        prisma.weightEntry.findFirst({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { measuredAt: 'desc' }],
          select: { weightKg: true },
        }),
      ]);

      const initialValues: DiagnosticProfileInput = {
        biologicalSex:
          (profile?.biologicalSex as BiologicalSexCode | null) ?? 'UNSPECIFIED',
        ageYears: profile?.ageYears ?? 28,
        heightCm: profile?.heightCm ?? 175,
        currentWeightKg: latestWeight?.weightKg ?? 72,
        targetWeightKg: profile?.targetWeightKg ?? null,
        activityLevel:
          (profile?.activityLevel as ActivityLevelCode | null) ?? 'MODERATE',
        primaryGoal:
          (profile?.primaryGoal as PrimaryGoalCode | null) ?? 'MAINTAIN',
        experienceLevel:
          (profile?.experienceLevel as ExperienceLevelCode | null) ??
          'INTERMEDIATE',
        trainingPreference:
          (profile?.trainingPreference as TrainingPreferenceCode | null) ??
          'HYBRID',
        equipmentAccess:
          (profile?.equipmentAccess as EquipmentAccessCode | null) ?? 'GYM',
        weeklySessions: Math.max(
          2,
          Math.min(6, profile?.weeklyWorkoutTarget ?? 3)
        ),
        sessionDurationMin: profile?.sessionDurationMin ?? 45,
        dietaryNotes: profile?.dietaryNotes ?? '',
        physicalConstraints: profile?.physicalConstraints ?? '',
      };

      const completed = Boolean(profile?.onboardingCompleted);
      return {
        onboardingCompleted: completed,
        onboardingCompletedAt: profile?.onboardingCompletedAt
          ? profile.onboardingCompletedAt.toISOString()
          : null,
        timezone: profile?.timezone ?? 'Europe/Paris',
        initialValues,
        diagnostic: completed ? buildCoachingDiagnostic(initialValues) : null,
      };
    },

    async saveAndApplyPlan(
      input: OnboardingDiagnosticPayload,
      now: Date = new Date()
    ): Promise<{
      diagnostic: FullCoachingDiagnostic;
      createdJourneyId: string | null;
    }> {
      const diagnostic = buildCoachingDiagnostic({
        biologicalSex: input.biologicalSex,
        ageYears: input.ageYears,
        heightCm: input.heightCm,
        currentWeightKg: input.currentWeightKg,
        targetWeightKg: input.targetWeightKg,
        activityLevel: input.activityLevel,
        primaryGoal: input.primaryGoal,
        experienceLevel: input.experienceLevel,
        trainingPreference: input.trainingPreference,
        equipmentAccess: input.equipmentAccess,
        weeklySessions: input.weeklySessions,
        sessionDurationMin: input.sessionDurationMin,
        dietaryNotes: input.dietaryNotes,
        physicalConstraints: input.physicalConstraints,
      });

      const timezone = input.timezone || 'Europe/Paris';
      const todayDayDate = getDayDateForInstant(now, timezone);

      // 1. Mise à jour du Profil complet + objectifs hydratation / poids / séances
      await prisma.profile.upsert({
        where: { userId },
        create: {
          userId,
          timezone,
          heightCm: input.heightCm,
          biologicalSex: input.biologicalSex,
          ageYears: input.ageYears,
          activityLevel: input.activityLevel,
          primaryGoal: input.primaryGoal,
          experienceLevel: input.experienceLevel,
          trainingPreference: input.trainingPreference,
          equipmentAccess: input.equipmentAccess,
          sessionDurationMin: input.sessionDurationMin,
          dietaryNotes: input.dietaryNotes?.trim() || null,
          physicalConstraints: input.physicalConstraints?.trim() || null,
          onboardingCompleted: true,
          onboardingCompletedAt: now,
          dailyWaterTargetMl: diagnostic.dailyWaterTargetMl,
          targetWeightKg: input.targetWeightKg,
          weeklyWorkoutTarget: input.weeklySessions,
        },
        update: {
          timezone,
          heightCm: input.heightCm,
          biologicalSex: input.biologicalSex,
          ageYears: input.ageYears,
          activityLevel: input.activityLevel,
          primaryGoal: input.primaryGoal,
          experienceLevel: input.experienceLevel,
          trainingPreference: input.trainingPreference,
          equipmentAccess: input.equipmentAccess,
          sessionDurationMin: input.sessionDurationMin,
          dietaryNotes: input.dietaryNotes?.trim() || null,
          physicalConstraints: input.physicalConstraints?.trim() || null,
          onboardingCompleted: true,
          onboardingCompletedAt: now,
          dailyWaterTargetMl: diagnostic.dailyWaterTargetMl,
          targetWeightKg: input.targetWeightKg,
          weeklyWorkoutTarget: input.weeklySessions,
        },
      });

      // 2. Application des cibles caloriques et macronutriments calculées
      await prisma.nutritionGoal.upsert({
        where: { userId },
        create: {
          userId,
          caloriesTarget: diagnostic.dailyCaloriesTarget,
          proteinTargetG: diagnostic.proteinTargetG,
          carbsTargetG: diagnostic.carbsTargetG,
          fatTargetG: diagnostic.fatTargetG,
          fiberTargetG: diagnostic.fiberTargetG,
        },
        update: {
          caloriesTarget: diagnostic.dailyCaloriesTarget,
          proteinTargetG: diagnostic.proteinTargetG,
          carbsTargetG: diagnostic.carbsTargetG,
          fatTargetG: diagnostic.fatTargetG,
          fiberTargetG: diagnostic.fiberTargetG,
        },
      });

      // 3. Enregistrement idempotent de la pesée de départ
      const weightKey = `onboarding:${todayDayDate}:${input.currentWeightKg}`;
      const existingWeight = await prisma.weightEntry.findFirst({
        where: { userId, idempotencyKey: weightKey },
        select: { id: true },
      });
      if (!existingWeight) {
        await prisma.weightEntry.create({
          data: {
            userId,
            weightKg: input.currentWeightKg,
            inputUnit: 'KG',
            dayDate: todayDayDate,
            measuredAt: now,
            notes: 'Pesée initiale (bilan personnalisé)',
            idempotencyKey: weightKey,
          },
        });
      }

      // 4. Création optionnelle d'un parcours démarrage 4 semaines si l'utilisateur n'en a pas encore
      let createdJourneyId: string | null = null;
      if (input.createStarterJourney) {
        const existingJourneys = await prisma.journey.count({
          where: { userId },
        });
        if (existingJourneys === 0) {
          const journey = await createChallengeService(
            prisma,
            userId
          ).createJourney(
            {
              title: `Plan démarrage 4 semaines — ${diagnostic.workoutPlan.programTitle}`,
              category: 'Bilan personnalisé',
              description: `Cible ${diagnostic.dailyCaloriesTarget} kcal/j · ${diagnostic.proteinTargetG} g protéines · ${(diagnostic.dailyWaterTargetMl / 1000).toFixed(1)} L d’eau.`,
              status: 'ACTIVE',
              steps: [
                {
                  title: 'Semaine 1 : installer les repères repas & eau',
                  description: `Suivre le journal repas autour de ${diagnostic.dailyCaloriesTarget} kcal/j et ${(diagnostic.dailyWaterTargetMl / 1000).toFixed(1)} L d’eau.`,
                },
                {
                  title: `Semaine 2 : valider ${input.weeklySessions} séances`,
                  description: `Suivre le format ${input.sessionDurationMin} min du plan proposé sans forcer la charge.`,
                },
                {
                  title: 'Semaine 3 : constance protéines & récupération',
                  description: `Approcher ${diagnostic.proteinTargetG} g de protéines par jour et noter son ressenti.`,
                },
                {
                  title: 'Semaine 4 : bilan poids moyen & ajustement',
                  description:
                    'Comparer la tendance sur /stats et ajuster le bilan si nécessaire.',
                },
              ],
            },
            now
          );
          createdJourneyId = journey.id;
        }
      }

      return { diagnostic, createdJourneyId };
    },
  };
}
