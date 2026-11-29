import { z } from 'zod';
import { foodUnitEnum, mealCategoryEnum } from './food';
import { exerciseTypeEnum, workoutEntryInputSchema } from './workout';
import { waterUnitEnum, weightUnitEnum } from './biometrics';

const dayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (attendu : YYYY-MM-DD).');

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(1, 'La clé d’idempotence ne peut pas être vide.')
  .max(128, 'La clé d’idempotence ne peut pas dépasser 128 caractères.')
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    'La clé d’idempotence accepte uniquement lettres, chiffres et . _ : -'
  );

export const createShortcutTokenSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Donnez un nom d’au moins 2 caractères (ex. iPhone Thomas).')
    .max(60, 'Le nom du token ne peut pas dépasser 60 caractères.'),
  expiresInDays: z
    .number()
    .int()
    .min(1, 'La durée minimale est 1 jour.')
    .max(365, 'La durée maximale est 365 jours.')
    .nullable()
    .optional(),
});

export const shortcutWaterSchema = z.object({
  amount: z
    .number({ error: 'La quantité d’eau (amount) doit être un nombre.' })
    .positive('La quantité d’eau doit être strictement positive.')
    .max(10000, 'La quantité d’eau semble trop élevée (max 10 000).'),
  unit: waterUnitEnum.optional().default('ML'),
  dayDate: dayDateSchema.optional(),
  label: z.string().trim().max(100).nullable().optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const shortcutWeightSchema = z.object({
  weight: z
    .number({ error: 'Le poids (weight) doit être un nombre.' })
    .positive('Le poids doit être strictement positif.')
    .max(600, 'Le poids doit être réaliste (<= 600).'),
  unit: weightUnitEnum.optional().default('KG'),
  dayDate: dayDateSchema.optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});

const nonNegativeNullable = z
  .number()
  .min(0, 'Une valeur nutritionnelle ne peut pas être négative.')
  .max(10000)
  .nullable()
  .optional();

/**
 * Payload Shortcut pour enregistrer une prise alimentaire :
 * - Mode 1 (recommandé) : `foodId` (aliment existant du catalogue de l'utilisateur)
 * - Mode 2 : `foodName` (recherche exacte dans le catalogue utilisateur, ou valeurs explicites fournies
 *   sans jamais inventer de nutriments manquants : null reste null).
 */
export const shortcutFoodSchema = z
  .object({
    foodId: z.string().trim().min(1).optional(),
    foodName: z.string().trim().min(1).max(140).optional(),
    quantity: z
      .number({ error: 'La quantité doit être un nombre.' })
      .positive('La quantité doit être strictement positive.')
      .max(100000),
    unit: foodUnitEnum.optional().default('PORTION'),
    mealCategory: mealCategoryEnum.optional().default('SNACK'),
    dayDate: dayDateSchema.optional(),
    calories: nonNegativeNullable,
    proteinG: nonNegativeNullable,
    carbsG: nonNegativeNullable,
    fatG: nonNegativeNullable,
    fiberG: nonNegativeNullable,
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.foodId && !data.foodName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['foodId'],
        message: 'Spécifiez soit "foodId" (catalogue), soit "foodName".',
      });
    }
  });

export const shortcutWorkoutSchema = z.object({
  title: z
    .string({ error: 'Le titre de la séance (title) est requis.' })
    .trim()
    .min(1, 'Le titre de la séance est requis.')
    .max(140),
  category: exerciseTypeEnum.optional().default('STRENGTH'),
  dayDate: dayDateSchema.optional(),
  durationMin: z
    .number()
    .int()
    .min(1, 'La durée doit être >= 1 minute.')
    .max(1440, 'La durée ne peut pas dépasser 1440 minutes.')
    .nullable()
    .optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  entries: z.array(workoutEntryInputSchema).max(50).optional().default([]),
  idempotencyKey: idempotencyKeySchema.optional(),
});

export type CreateShortcutTokenInput = z.infer<typeof createShortcutTokenSchema>;
export type ShortcutWaterInput = z.infer<typeof shortcutWaterSchema>;
export type ShortcutWeightInput = z.infer<typeof shortcutWeightSchema>;
export type ShortcutFoodInput = z.infer<typeof shortcutFoodSchema>;
export type ShortcutWorkoutInput = z.infer<typeof shortcutWorkoutSchema>;
