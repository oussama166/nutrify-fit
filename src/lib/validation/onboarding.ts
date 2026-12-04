import { z } from 'zod';

export const onboardingDiagnosticSchema = z.object({
  biologicalSex: z.enum(['FEMALE', 'MALE', 'UNSPECIFIED']),
  ageYears: z.coerce
    .number()
    .int('Âge entier requis.')
    .min(16, 'Âge minimum : 16 ans.')
    .max(95, 'Âge maximum : 95 ans.'),
  heightCm: z.coerce
    .number()
    .min(130, 'Taille comprise entre 130 et 230 cm.')
    .max(230, 'Taille comprise entre 130 et 230 cm.'),
  currentWeightKg: z.coerce
    .number()
    .min(35, 'Poids compris entre 35 et 250 kg.')
    .max(250, 'Poids compris entre 35 et 250 kg.'),
  targetWeightKg: z
    .union([
      z.literal(''),
      z.null(),
      z.undefined(),
      z.coerce
        .number()
        .min(35, 'Poids cible compris entre 35 et 250 kg.')
        .max(250, 'Poids cible compris entre 35 et 250 kg.'),
    ])
    .transform((v) => (v === '' || v === undefined ? null : v)),
  timezone: z.string().trim().min(3).max(60).optional().default('Europe/Paris'),
  activityLevel: z.enum([
    'SEDENTARY',
    'LIGHT',
    'MODERATE',
    'ACTIVE',
    'VERY_ACTIVE',
  ]),
  primaryGoal: z.enum(['CUT', 'MAINTAIN', 'BULK', 'RECOMP']),
  experienceLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  trainingPreference: z.enum(['STRENGTH', 'CARDIO', 'COMBAT', 'HYBRID']),
  equipmentAccess: z.enum([
    'BODYWEIGHT',
    'HOME_DUMBBELLS',
    'GYM',
    'COMBAT_CLUB',
  ]),
  weeklySessions: z.coerce.number().int().min(2).max(6),
  sessionDurationMin: z.coerce
    .number()
    .int()
    .refine((v) => v === 30 || v === 45 || v === 60, {
      message: 'Durée attendue : 30, 45 ou 60 minutes.',
    }),
  dietaryNotes: z.string().trim().max(300).optional().nullable(),
  physicalConstraints: z.string().trim().max(300).optional().nullable(),
  createStarterJourney: z.boolean().optional().default(true),
});

export type OnboardingDiagnosticPayload = z.infer<
  typeof onboardingDiagnosticSchema
>;
