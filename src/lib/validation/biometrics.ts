import { z } from 'zod';
import { isValidDayDate } from '@/lib/domain/date';
import { toCanonicalWaterMl, toCanonicalWeightKg } from '@/lib/domain/biometrics';

export const waterUnitEnum = z.enum(['ML', 'OZ']);
export const weightUnitEnum = z.enum(['KG', 'LB']);
export const statsPeriodEnum = z.enum(['7d', '30d', '90d', 'all']);

const optionalNote = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const createWaterEntrySchema = z
  .object({
    amount: z
      .number()
      .finite('Quantité invalide.')
      .positive('La quantité doit être strictement positive.'),
    unit: waterUnitEnum.optional().default('ML'),
    dayDate: z
      .string()
      .refine((d) => isValidDayDate(d), {
        message: 'Format de date attendu : YYYY-MM-DD.',
      })
      .optional(),
    label: optionalNote(120),
  })
  .superRefine((data, ctx) => {
    const ml = toCanonicalWaterMl(data.amount, data.unit);
    if (ml < 10 || ml > 5000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amount'],
        message: 'Une prise d’eau doit être comprise entre 10 ml et 5 000 ml.',
      });
    }
  });

export const updateWaterEntrySchema = z
  .object({
    amount: z.number().finite().positive().optional(),
    unit: waterUnitEnum.optional().default('ML'),
    dayDate: z
      .string()
      .refine((d) => isValidDayDate(d), {
        message: 'Format de date attendu : YYYY-MM-DD.',
      })
      .optional(),
    label: optionalNote(120),
  })
  .superRefine((data, ctx) => {
    if (data.amount !== undefined) {
      const ml = toCanonicalWaterMl(data.amount, data.unit);
      if (ml < 10 || ml > 5000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amount'],
          message: 'Une prise d’eau doit être comprise entre 10 ml et 5 000 ml.',
        });
      }
    }
  });

export const createWeightEntrySchema = z
  .object({
    weight: z
      .number()
      .finite('Poids invalide.')
      .positive('Le poids doit être strictement positif.'),
    unit: weightUnitEnum.optional().default('KG'),
    dayDate: z
      .string()
      .refine((d) => isValidDayDate(d), {
        message: 'Format de date attendu : YYYY-MM-DD.',
      })
      .optional(),
    notes: optionalNote(300),
  })
  .superRefine((data, ctx) => {
    const kg = toCanonicalWeightKg(data.weight, data.unit);
    if (kg < 20 || kg > 350) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['weight'],
        message: 'Le poids doit être compris entre 20 kg et 350 kg.',
      });
    }
  });

export const updateWeightEntrySchema = z
  .object({
    weight: z.number().finite().positive().optional(),
    unit: weightUnitEnum.optional().default('KG'),
    dayDate: z
      .string()
      .refine((d) => isValidDayDate(d), {
        message: 'Format de date attendu : YYYY-MM-DD.',
      })
      .optional(),
    notes: optionalNote(300),
  })
  .superRefine((data, ctx) => {
    if (data.weight !== undefined) {
      const kg = toCanonicalWeightKg(data.weight, data.unit);
      if (kg < 20 || kg > 350) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['weight'],
          message: 'Le poids doit être compris entre 20 kg et 350 kg.',
        });
      }
    }
  });

export type CreateWaterEntryPayload = z.infer<typeof createWaterEntrySchema>;
export type UpdateWaterEntryPayload = z.infer<typeof updateWaterEntrySchema>;
export type CreateWeightEntryPayload = z.infer<typeof createWeightEntrySchema>;
export type UpdateWeightEntryPayload = z.infer<typeof updateWeightEntrySchema>;
