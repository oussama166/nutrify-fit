import { z } from 'zod';

export const foodUnitEnum = z.enum([
  'G',
  'ML',
  'UNIT',
  'PORTION',
  'TBSP',
  'TSP',
  'CUP',
]);

export const mealCategoryEnum = z.enum([
  'BREAKFAST',
  'LUNCH',
  'DINNER',
  'SNACK',
]);

const nullableNonNegativeNumber = z
  .number()
  .finite('La valeur doit être un nombre valide.')
  .min(0, 'La valeur nutritionnelle ne peut pas être négative.')
  .max(100_000, 'Valeur nutritionnelle hors limites réalistes.')
  .nullable()
  .optional();

const optionalShortString = z
  .string()
  .trim()
  .max(120, 'Maximum 120 caractères.')
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

const baseFoodSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Le nom de l’aliment doit contenir au moins 2 caractères.')
    .max(140, 'Le nom de l’aliment ne peut pas dépasser 140 caractères.'),
  brand: optionalShortString,
  category: optionalShortString,
  referenceQuantity: z
    .number()
    .finite()
    .positive('La quantité de référence doit être strictement positive.')
    .max(10_000, 'La quantité de référence est trop élevée.')
    .default(100),
  referenceUnit: foodUnitEnum.default('G'),
  servingSize: z
    .number()
    .finite()
    .positive('La taille de portion doit être strictement positive.')
    .max(10_000)
    .nullable()
    .optional(),
  servingUnit: foodUnitEnum.nullable().optional(),
  calories: nullableNonNegativeNumber,
  proteinG: nullableNonNegativeNumber,
  carbsG: nullableNonNegativeNumber,
  fatG: nullableNonNegativeNumber,
  fiberG: nullableNonNegativeNumber,
  isFavorite: z.boolean().optional().default(false),
});

export const createFoodSchema = baseFoodSchema.superRefine((data, ctx) => {
  const hasSize = data.servingSize !== null && data.servingSize !== undefined;
  const hasUnit = data.servingUnit !== null && data.servingUnit !== undefined;
  if (hasSize !== hasUnit) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['servingSize'],
      message:
        'La taille de portion et son unité doivent être renseignées ensemble ou laissées vides.',
    });
  }
});

export const updateFoodSchema = baseFoodSchema
  .partial()
  .superRefine((data, ctx) => {
    const hasSize = data.servingSize !== undefined && data.servingSize !== null;
    const hasUnit = data.servingUnit !== undefined && data.servingUnit !== null;
    if (
      (data.servingSize !== undefined || data.servingUnit !== undefined) &&
      hasSize !== hasUnit
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['servingSize'],
        message:
          'La taille de portion et son unité doivent être mises à jour ensemble.',
      });
    }
  });

export const createFoodEntrySchema = z.object({
  foodId: z.string().trim().min(1, 'Identifiant aliment requis.'),
  quantity: z
    .number()
    .finite()
    .positive('La quantité consommée doit être strictement positive.')
    .max(10_000, 'Quantité consommée hors limites.'),
  unit: foodUnitEnum,
  mealId: z.string().trim().min(1).optional(),
  mealCategory: mealCategoryEnum.optional().default('LUNCH'),
  dayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date attendu : YYYY-MM-DD.')
    .optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

export type CreateFoodPayload = z.infer<typeof createFoodSchema>;
export type UpdateFoodPayload = z.infer<typeof updateFoodSchema>;
export type CreateFoodEntryPayload = z.infer<typeof createFoodEntrySchema>;
