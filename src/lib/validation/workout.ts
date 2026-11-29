import { z } from 'zod';
import { isValidDayDate } from '@/lib/domain/date';
import { validateWorkoutEntryByType } from '@/lib/domain/workout';

export const exerciseTypeEnum = z.enum([
  'STRENGTH',
  'CARDIO',
  'MOBILITY',
  'OTHER',
]);

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const createExerciseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Le nom de l’exercice doit contenir au moins 2 caractères.')
    .max(120, 'Maximum 120 caractères.'),
  type: exerciseTypeEnum.default('STRENGTH'),
  muscleGroup: optionalTrimmed(80),
  defaultUnit: optionalTrimmed(30),
  notes: optionalTrimmed(500),
  isFavorite: z.boolean().optional().default(false),
});

export const updateExerciseSchema = createExerciseSchema.partial();

export const workoutEntryInputSchema = z
  .object({
    exerciseId: z.string().trim().min(1).nullable().optional(),
    exerciseName: z
      .string()
      .trim()
      .min(2, 'Nom de l’exercice requis.')
      .max(120),
    exerciseType: exerciseTypeEnum,
    sets: z.number().int().min(1).max(100).nullable().optional(),
    reps: z.number().int().min(1).max(1000).nullable().optional(),
    loadKg: z.number().finite().min(0).max(1000).nullable().optional(),
    durationSec: z.number().int().min(1).max(86_400).nullable().optional(),
    distanceKm: z.number().finite().positive().max(500).nullable().optional(),
    notes: optionalTrimmed(400),
  })
  .superRefine((entry, ctx) => {
    const errors = validateWorkoutEntryByType(entry);
    for (const message of errors) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message,
      });
    }
  });

export const createWorkoutSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Le titre de la séance doit contenir au moins 2 caractères.')
    .max(140, 'Maximum 140 caractères.'),
  category: exerciseTypeEnum.default('STRENGTH'),
  dayDate: z
    .string()
    .refine((d) => isValidDayDate(d), {
      message: 'Format de date invalide (attendu : YYYY-MM-DD).',
    })
    .optional(),
  durationMin: z
    .number()
    .int('La durée doit être un nombre entier de minutes.')
    .min(1, 'Durée minimale : 1 minute.')
    .max(600, 'Durée maximale : 600 minutes.')
    .nullable()
    .optional(),
  notes: optionalTrimmed(1000),
  entries: z
    .array(workoutEntryInputSchema)
    .min(1, 'Ajoutez au moins un exercice à la séance.')
    .max(50, 'Maximum 50 exercices par séance.'),
});

export const updateWorkoutSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  category: exerciseTypeEnum.optional(),
  dayDate: z
    .string()
    .refine((d) => isValidDayDate(d), {
      message: 'Format de date invalide (attendu : YYYY-MM-DD).',
    })
    .optional(),
  durationMin: z.number().int().min(1).max(600).nullable().optional(),
  notes: optionalTrimmed(1000),
  entries: z.array(workoutEntryInputSchema).min(1).max(50).optional(),
});

export type CreateExercisePayload = z.infer<typeof createExerciseSchema>;
export type UpdateExercisePayload = z.infer<typeof updateExerciseSchema>;
export type WorkoutEntryInput = z.infer<typeof workoutEntryInputSchema>;
export type CreateWorkoutPayload = z.infer<typeof createWorkoutSchema>;
export type UpdateWorkoutPayload = z.infer<typeof updateWorkoutSchema>;
