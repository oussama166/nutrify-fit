import { z } from 'zod';
import { foodUnitEnum, mealCategoryEnum } from './food';

export const updateFoodEntrySchema = z.object({
  quantity: z
    .number()
    .finite('Quantité invalide.')
    .positive('La quantité doit être strictement positive.')
    .max(10_000, 'Quantité hors limites.'),
  unit: foodUnitEnum,
  mealCategory: mealCategoryEnum.optional(),
});

export type UpdateFoodEntryPayload = z.infer<typeof updateFoodEntrySchema>;
