import { z } from 'zod';
import {
  CHALLENGE_BOUNDS,
  CHALLENGE_METRIC_TYPES,
  CHALLENGE_STATUSES,
  JOURNEY_STATUSES,
  JOURNEY_STEP_STATUSES,
  validateChallengeBounds,
} from '@/lib/domain/challenges';

const dayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date attendu : AAAA-MM-JJ.');

export const challengeStatusSchema = z.enum([
  CHALLENGE_STATUSES[0],
  ...CHALLENGE_STATUSES.slice(1),
] as [
  (typeof CHALLENGE_STATUSES)[number],
  ...(typeof CHALLENGE_STATUSES)[number][],
]);

export const challengeMetricTypeSchema = z.enum([
  CHALLENGE_METRIC_TYPES[0],
  ...CHALLENGE_METRIC_TYPES.slice(1),
] as [
  (typeof CHALLENGE_METRIC_TYPES)[number],
  ...(typeof CHALLENGE_METRIC_TYPES)[number][],
]);

export const journeyStatusSchema = z.enum([
  JOURNEY_STATUSES[0],
  ...JOURNEY_STATUSES.slice(1),
] as [
  (typeof JOURNEY_STATUSES)[number],
  ...(typeof JOURNEY_STATUSES)[number][],
]);

export const journeyStepStatusSchema = z.enum([
  JOURNEY_STEP_STATUSES[0],
  ...JOURNEY_STEP_STATUSES.slice(1),
] as [
  (typeof JOURNEY_STEP_STATUSES)[number],
  ...(typeof JOURNEY_STEP_STATUSES)[number][],
]);

export const createChallengeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Le titre doit contenir au moins 2 caractères.')
      .max(120, 'Le titre est limité à 120 caractères.'),
    description: z.string().trim().max(500).optional().nullable(),
    metricType: challengeMetricTypeSchema,
    targetValue: z.coerce.number().positive('La cible doit être positive.'),
    dailyThreshold: z.coerce
      .number()
      .min(CHALLENGE_BOUNDS.minWaterDailyMl)
      .max(CHALLENGE_BOUNDS.maxWaterDailyMl)
      .optional()
      .nullable(),
    unit: z.string().trim().min(1).max(30).optional(),
    startDate: dayDateSchema,
    endDate: dayDateSchema,
    status: z.enum(['DRAFT', 'ACTIVE']).optional().default('ACTIVE'),
  })
  .superRefine((data, ctx) => {
    const error = validateChallengeBounds({
      metricType: data.metricType,
      targetValue: data.targetValue,
      dailyThreshold: data.dailyThreshold,
      startDate: data.startDate,
      endDate: data.endDate,
    });
    if (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error,
      });
    }
  });

export const updateChallengeSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  targetValue: z.coerce.number().positive().optional(),
  dailyThreshold: z.coerce
    .number()
    .min(CHALLENGE_BOUNDS.minWaterDailyMl)
    .max(CHALLENGE_BOUNDS.maxWaterDailyMl)
    .optional()
    .nullable(),
  unit: z.string().trim().min(1).max(30).optional(),
  startDate: dayDateSchema.optional(),
  endDate: dayDateSchema.optional(),
  status: challengeStatusSchema.optional(),
});

export const createChallengeLogSchema = z.object({
  dayDate: dayDateSchema.optional(),
  value: z.coerce
    .number()
    .positive('La valeur doit être strictement positive.')
    .max(500, 'La valeur saisie est trop élevée.'),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const createJourneySchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Le titre du parcours doit contenir au moins 2 caractères.')
    .max(120),
  description: z.string().trim().max(600).optional().nullable(),
  category: z.string().trim().max(50).optional().nullable(),
  status: z.enum(['DRAFT', 'ACTIVE']).optional().default('ACTIVE'),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(2, 'Chaque étape doit avoir un titre.').max(120),
        description: z.string().trim().max(400).optional().nullable(),
      })
    )
    .min(1, 'Ajoutez au moins une étape à votre parcours.')
    .max(20, 'Un parcours est limité à 20 étapes.'),
});

export const updateJourneySchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(600).optional().nullable(),
  category: z.string().trim().max(50).optional().nullable(),
  status: journeyStatusSchema.optional(),
});

export const createJourneyStepSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().nullable(),
});

export const updateJourneyStepSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  status: journeyStepStatusSchema.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;
export type UpdateChallengeInput = z.infer<typeof updateChallengeSchema>;
export type CreateChallengeLogInput = z.infer<typeof createChallengeLogSchema>;
export type CreateJourneyInput = z.infer<typeof createJourneySchema>;
export type UpdateJourneyInput = z.infer<typeof updateJourneySchema>;
export type CreateJourneyStepInput = z.infer<typeof createJourneyStepSchema>;
export type UpdateJourneyStepInput = z.infer<typeof updateJourneyStepSchema>;
