import { z } from 'zod';
import { isValidTimezone } from '@/lib/domain/date';

export const updateGoalsSchema = z.object({
  caloriesTarget: z
    .number()
    .int('L’objectif calorique doit être un entier.')
    .min(800, 'Objectif calorique minimal : 800 kcal.')
    .max(10_000, 'Objectif calorique maximal : 10 000 kcal.'),
  proteinTargetG: z
    .number()
    .finite()
    .min(10, 'Minimum 10 g de protéines.')
    .max(600, 'Maximum 600 g de protéines.'),
  carbsTargetG: z
    .number()
    .finite()
    .min(0, 'Les glucides ne peuvent pas être négatifs.')
    .max(1200, 'Maximum 1 200 g de glucides.'),
  fatTargetG: z
    .number()
    .finite()
    .min(10, 'Minimum 10 g de lipides.')
    .max(400, 'Maximum 400 g de lipides.'),
  fiberTargetG: z
    .number()
    .finite()
    .min(0, 'Les fibres ne peuvent pas être négatives.')
    .max(150, 'Maximum 150 g de fibres.')
    .nullable()
    .optional(),
  dailyWaterTargetMl: z
    .number()
    .int()
    .min(500, 'Minimum 500 ml par jour.')
    .max(10_000, 'Maximum 10 000 ml par jour.')
    .optional(),
  targetWeightKg: z
    .number()
    .finite()
    .min(30, 'Poids cible minimal : 30 kg.')
    .max(300, 'Poids cible maximal : 300 kg.')
    .nullable()
    .optional(),
  weeklyWorkoutTarget: z
    .number()
    .int()
    .min(0, 'Minimum 0 séance par semaine.')
    .max(14, 'Maximum 14 séances par semaine.')
    .optional(),
  timezone: z
    .string()
    .trim()
    .refine((tz) => isValidTimezone(tz), {
      message: 'Fuseau horaire IANA invalide (ex. Europe/Paris).',
    })
    .optional(),
});

export type UpdateGoalsPayload = z.infer<typeof updateGoalsSchema>;
