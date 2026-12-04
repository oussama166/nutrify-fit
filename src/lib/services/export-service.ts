import type { PrismaClient } from '@/generated/prisma/client';
import {
  buildCsvDocument,
  type ExportCsvDataset,
} from '@/lib/domain/export';

export interface UserDataExportPayload {
  schemaVersion: 'nutrifit-export-v1';
  exportedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    totpEnabled: boolean;
    createdAt: string;
  };
  profile: Record<string, unknown> | null;
  nutritionGoal: Record<string, unknown> | null;
  foods: Array<Record<string, unknown>>;
  meals: Array<Record<string, unknown>>;
  exercises: Array<Record<string, unknown>>;
  workouts: Array<Record<string, unknown>>;
  combatDisciplines: Array<Record<string, unknown>>;
  combatTechniques: Array<Record<string, unknown>>;
  combatSessions: Array<Record<string, unknown>>;
  waterEntries: Array<Record<string, unknown>>;
  weightEntries: Array<Record<string, unknown>>;
  challenges: Array<Record<string, unknown>>;
  journeys: Array<Record<string, unknown>>;
  reminders: Array<Record<string, unknown>>;
}

export function createExportService(prisma: PrismaClient, userId: string) {
  return {
    /**
     * Exporte l'intégralité des données de l'utilisateur connecté au format JSON.
     * Aucun secret (passwordHash, totpSecret, tokenHash) n'est jamais inclus.
     */
    async exportJson(): Promise<UserDataExportPayload> {
      const [
        user,
        profile,
        nutritionGoal,
        foods,
        meals,
        exercises,
        workouts,
        combatDisciplines,
        combatTechniques,
        combatSessions,
        waterEntries,
        weightEntries,
        challenges,
        journeys,
        reminders,
      ] = await Promise.all([
        prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            totpEnabled: true,
            createdAt: true,
          },
        }),
        prisma.profile.findUnique({ where: { userId } }),
        prisma.nutritionGoal.findUnique({ where: { userId } }),
        prisma.food.findMany({
          where: { userId },
          orderBy: { name: 'asc' },
        }),
        prisma.meal.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { createdAt: 'desc' }],
          include: { entries: { orderBy: { createdAt: 'asc' } } },
        }),
        prisma.exercise.findMany({
          where: { userId },
          orderBy: { name: 'asc' },
        }),
        prisma.workout.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
          include: { entries: { orderBy: { orderIndex: 'asc' } } },
        }),
        prisma.combatDiscipline.findMany({
          where: { userId },
          orderBy: { name: 'asc' },
        }),
        prisma.combatTechnique.findMany({
          where: { userId },
          orderBy: { name: 'asc' },
        }),
        prisma.combatSession.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
          include: {
            discipline: { select: { name: true } },
            techniques: true,
          },
        }),
        prisma.waterEntry.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }],
        }),
        prisma.weightEntry.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { measuredAt: 'desc' }],
        }),
        prisma.challenge.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: { logs: { orderBy: { dayDate: 'desc' } } },
        }),
        prisma.journey.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: { steps: { orderBy: { orderIndex: 'asc' } } },
        }),
        prisma.reminderPreference.findMany({
          where: { userId },
          orderBy: { kind: 'asc' },
        }),
      ]);

      return {
        schemaVersion: 'nutrifit-export-v1',
        exportedAt: new Date().toISOString(),
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          totpEnabled: user.totpEnabled,
          createdAt: user.createdAt.toISOString(),
        },
        profile: profile ? { ...profile } : null,
        nutritionGoal: nutritionGoal ? { ...nutritionGoal } : null,
        foods: foods.map((f) => ({ ...f })),
        meals: meals.map((m) => ({ ...m })),
        exercises: exercises.map((e) => ({ ...e })),
        workouts: workouts.map((w) => ({ ...w })),
        combatDisciplines: combatDisciplines.map((d) => ({ ...d })),
        combatTechniques: combatTechniques.map((t) => ({ ...t })),
        combatSessions: combatSessions.map((s) => ({ ...s })),
        waterEntries: waterEntries.map((w) => ({ ...w })),
        weightEntries: weightEntries.map((w) => ({ ...w })),
        challenges: challenges.map((c) => ({ ...c })),
        journeys: journeys.map((j) => ({ ...j })),
        reminders: reminders.map((r) => ({ ...r })),
      };
    },

    async exportCsv(dataset: ExportCsvDataset): Promise<{
      filename: string;
      csv: string;
      rowCount: number;
    }> {
      const today = new Date().toISOString().slice(0, 10);

      if (dataset === 'meals') {
        const entries = await prisma.foodEntry.findMany({
          where: { userId },
          orderBy: [{ meal: { dayDate: 'desc' } }, { createdAt: 'asc' }],
          include: { meal: { select: { dayDate: true, category: true } } },
        });
        const rows = entries.map((e) => [
          e.meal.dayDate,
          e.meal.category,
          e.foodNameSnapshot,
          e.quantity,
          e.unit,
          e.caloriesSnapshot ?? '',
          e.proteinGSnapshot ?? '',
          e.carbsGSnapshot ?? '',
          e.fatGSnapshot ?? '',
          e.fiberGSnapshot ?? '',
        ]);
        return {
          filename: `nutrifit-repas-${today}.csv`,
          csv: buildCsvDocument(
            [
              'date',
              'repas',
              'aliment',
              'quantite',
              'unite',
              'calories_kcal',
              'proteines_g',
              'glucides_g',
              'lipides_g',
              'fibres_g',
            ],
            rows
          ),
          rowCount: rows.length,
        };
      }

      if (dataset === 'water') {
        const entries = await prisma.waterEntry.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }],
        });
        const rows = entries.map((e) => [
          e.dayDate,
          e.loggedAt.toISOString(),
          e.amountMl,
          e.label ?? '',
        ]);
        return {
          filename: `nutrifit-hydratation-${today}.csv`,
          csv: buildCsvDocument(['date', 'horodatage', 'volume_ml', 'libelle'], rows),
          rowCount: rows.length,
        };
      }

      if (dataset === 'weight') {
        const entries = await prisma.weightEntry.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { measuredAt: 'desc' }],
        });
        const rows = entries.map((e) => [
          e.dayDate,
          e.measuredAt.toISOString(),
          e.weightKg,
          e.inputUnit,
          e.notes ?? '',
        ]);
        return {
          filename: `nutrifit-poids-${today}.csv`,
          csv: buildCsvDocument(
            ['date', 'horodatage', 'poids_kg', 'unite_saisie', 'notes'],
            rows
          ),
          rowCount: rows.length,
        };
      }

      if (dataset === 'workouts') {
        const workouts = await prisma.workout.findMany({
          where: { userId },
          orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
          include: { _count: { select: { entries: true } } },
        });
        const rows = workouts.map((w) => [
          w.dayDate,
          w.title,
          w.durationMin ?? '',
          w._count.entries,
          w.notes ?? '',
        ]);
        return {
          filename: `nutrifit-entrainements-${today}.csv`,
          csv: buildCsvDocument(
            ['date', 'titre', 'duree_min', 'nb_exercices', 'notes'],
            rows
          ),
          rowCount: rows.length,
        };
      }

      // combat
      const sessions = await prisma.combatSession.findMany({
        where: { userId },
        orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
        include: {
          discipline: { select: { name: true } },
          techniques: { select: { techniqueNameSnapshot: true } },
        },
      });
      const rows = sessions.map((s) => [
        s.dayDate,
        s.discipline.name,
        s.sessionType,
        s.title,
        s.roundCount,
        s.roundDurationSec,
        s.restDurationSec,
        s.perceivedIntensity,
        s.techniques.map((t) => t.techniqueNameSnapshot).join(' | '),
        s.notes ?? '',
      ]);
      return {
        filename: `nutrifit-combat-${today}.csv`,
        csv: buildCsvDocument(
          [
            'date',
            'discipline',
            'type',
            'titre',
            'rounds',
            'duree_round_sec',
            'repos_sec',
            'rpe',
            'techniques',
            'notes',
          ],
          rows
        ),
        rowCount: rows.length,
      };
    },
  };
}
