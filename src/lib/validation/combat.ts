import { z } from 'zod';

export const combatSessionTypeEnum = z.enum([
  'TECHNIQUE',
  'SAC',
  'PAOS',
  'SHADOW_BOXING',
  'SPARRING',
  'CONDITIONNEMENT',
]);

export const combatStatsPeriodEnum = z.enum(['7d', '30d', '90d', 'all']);

export const createCombatDisciplineSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Le nom de la discipline doit contenir au moins 2 caractères.')
    .max(60, 'Le nom de la discipline ne peut pas dépasser 60 caractères.'),
});

export const updateCombatDisciplineSchema = createCombatDisciplineSchema;

export const createCombatTechniqueSchema = z.object({
  disciplineId: z.string().trim().min(1, 'Choisissez une discipline.'),
  name: z
    .string()
    .trim()
    .min(2, 'Le nom de la technique doit contenir au moins 2 caractères.')
    .max(80, 'Le nom de la technique ne peut pas dépasser 80 caractères.'),
  category: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const updateCombatTechniqueSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  category: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

const dayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (YYYY-MM-DD).');

export const createCombatSessionSchema = z.object({
  disciplineId: z.string().trim().min(1, 'Sélectionnez une discipline.'),
  sessionType: combatSessionTypeEnum,
  title: z
    .string()
    .trim()
    .min(2, 'Donnez un titre à votre séance.')
    .max(140, 'Le titre est trop long.'),
  dayDate: dayDateSchema.optional(),
  roundCount: z
    .number({ error: 'Indiquez un nombre de rounds valide.' })
    .int()
    .min(1, 'Au moins 1 round requis.')
    .max(50, 'Maximum 50 rounds par séance.'),
  roundDurationSec: z
    .number({ error: 'Indiquez une durée de round valide.' })
    .int()
    .min(10, 'Durée minimale d’un round : 10 secondes.')
    .max(1800, 'Durée maximale d’un round : 30 minutes.'),
  restDurationSec: z
    .number({ error: 'Indiquez un temps de repos valide.' })
    .int()
    .min(0, 'Le temps de repos ne peut pas être négatif.')
    .max(600, 'Temps de repos maximal : 10 minutes.'),
  perceivedIntensity: z
    .number({ error: 'Choisissez une intensité RPE entre 1 et 10.' })
    .int()
    .min(1, 'RPE minimum : 1.')
    .max(10, 'RPE maximum : 10.'),
  notes: z.string().trim().max(1000).nullable().optional(),
  techniqueIds: z.array(z.string().trim().min(1)).max(30).optional().default([]),
});

export const updateCombatSessionSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  sessionType: combatSessionTypeEnum.optional(),
  roundCount: z.number().int().min(1).max(50).optional(),
  roundDurationSec: z.number().int().min(10).max(1800).optional(),
  restDurationSec: z.number().int().min(0).max(600).optional(),
  perceivedIntensity: z.number().int().min(1).max(10).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  techniqueIds: z.array(z.string().trim().min(1)).max(30).optional(),
});

export type CreateCombatDisciplineInput = z.infer<typeof createCombatDisciplineSchema>;
export type CreateCombatTechniqueInput = z.infer<typeof createCombatTechniqueSchema>;
export type UpdateCombatTechniqueInput = z.infer<typeof updateCombatTechniqueSchema>;
export type CreateCombatSessionInput = z.infer<typeof createCombatSessionSchema>;
export type UpdateCombatSessionInput = z.infer<typeof updateCombatSessionSchema>;
