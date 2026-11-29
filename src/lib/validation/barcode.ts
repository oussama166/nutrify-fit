import { z } from 'zod';
import { foodUnitEnum, mealCategoryEnum } from './food';

const nullableNutrientSchema = z
  .number()
  .min(0, 'Une valeur nutritionnelle ne peut pas être négative.')
  .max(10000, 'Valeur nutritionnelle trop élevée.')
  .nullable()
  .optional()
  .default(null);

const barcodeFormatEnum = z.enum(['EAN_13', 'EAN_8', 'UPC_A', 'QR_GS1']);
const nutriScoreEnum = z.enum(['A', 'B', 'C', 'D', 'E']);

export const confirmScannedFoodSchema = z.object({
  barcode: z.string().trim().min(8).max(32),
  barcodeFormat: barcodeFormatEnum.optional().default('EAN_13'),
  existingFoodId: z.string().trim().min(1).nullable().optional(),
  externalSource: z.string().trim().max(60).nullable().optional(),
  externalSourceId: z.string().trim().max(80).nullable().optional(),
  nutriScore: nutriScoreEnum.nullable().optional(),

  // Fiche de référence (pour calcul serveur + enregistrement catalogue optionnel)
  productName: z
    .string()
    .trim()
    .min(1, 'Le nom de l’aliment est requis.')
    .max(140),
  brand: z.string().trim().max(100).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
  referenceQuantity: z.number().positive().max(10000).default(100),
  referenceUnit: foodUnitEnum.default('G'),
  servingSize: z.number().positive().max(10000).nullable().optional(),
  servingUnit: foodUnitEnum.nullable().optional(),
  calories: nullableNutrientSchema,
  proteinG: nullableNutrientSchema,
  carbsG: nullableNutrientSchema,
  fatG: nullableNutrientSchema,
  fiberG: nullableNutrientSchema,

  // Consommation choisie par l'utilisateur
  quantity: z
    .number({ error: 'La quantité consommée est requise.' })
    .positive('La quantité doit être strictement positive.')
    .max(100000),
  unit: foodUnitEnum.default('G'),
  mealCategory: mealCategoryEnum.default('LUNCH'),
  dayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (YYYY-MM-DD).')
    .optional(),

  saveToCatalog: z.boolean().optional().default(true),
  isFavorite: z.boolean().optional().default(false),
});

export type ConfirmScannedFoodPayload = z.infer<typeof confirmScannedFoodSchema>;
