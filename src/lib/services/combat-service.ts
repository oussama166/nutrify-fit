import {
  CombatSessionType,
  type PrismaClient,
} from '@/generated/prisma/client';
import {
  aggregateCombatStats,
  computeCombatSessionMetrics,
  slugifyDisciplineName,
  type CombatAggregatedStats,
  type CombatSessionTypeCode,
  type CombatStatsPeriod,
} from '@/lib/domain/combat';
import { getDayDateForInstant, shiftDayDate } from '@/lib/domain/date';
import { createGoalsService } from '@/lib/services/goals-service';
import type {
  CreateCombatDisciplineInput,
  CreateCombatSessionInput,
  CreateCombatTechniqueInput,
  UpdateCombatSessionInput,
  UpdateCombatTechniqueInput,
} from '@/lib/validation/combat';

export class CombatServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = 'COMBAT_ERROR') {
    super(message);
    this.name = 'CombatServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface SerializedCombatDiscipline {
  id: string;
  name: string;
  slug: string;
  isDefault: boolean;
  techniqueCount: number;
  sessionCount: number;
}

export interface SerializedCombatTechnique {
  id: string;
  disciplineId: string;
  disciplineName: string;
  name: string;
  category: string | null;
  notes: string | null;
}

export interface SerializedCombatSession {
  id: string;
  disciplineId: string;
  disciplineName: string;
  sessionType: CombatSessionTypeCode;
  title: string;
  dayDate: string;
  startedAt: string;
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
  workDurationSec: number;
  totalRestDurationSec: number;
  totalDurationSec: number;
  perceivedIntensity: number;
  notes: string | null;
  techniques: Array<{
    id: string;
    techniqueId: string | null;
    name: string;
    notes: string | null;
  }>;
}

export interface CombatOverview {
  todayDayDate: string;
  timezone: string;
  period: CombatStatsPeriod;
  disciplines: SerializedCombatDiscipline[];
  techniques: SerializedCombatTechnique[];
  sessions: SerializedCombatSession[];
  stats: CombatAggregatedStats;
}

const DEFAULT_DISCIPLINES: Array<{
  name: string;
  techniques: Array<{ name: string; category: string }>;
}> = [
  {
    name: 'Boxe anglaise',
    techniques: [
      { name: 'Jab-Cross (1-2)', category: 'Poings' },
      { name: 'Esquive rotative', category: 'Défense' },
      { name: 'Crochet au corps', category: 'Poings' },
    ],
  },
  {
    name: 'Kickboxing',
    techniques: [
      { name: 'Low kick jambe arrière', category: 'Jambes' },
      { name: 'Enchaînement poings-pieds', category: 'Combinaison' },
      { name: 'Blocage tibia', category: 'Défense' },
    ],
  },
  {
    name: 'Muay Thaï',
    techniques: [
      { name: 'Teep d’arrêt', category: 'Jambes' },
      { name: 'Middle kick', category: 'Jambes' },
      { name: 'Saisie de clinch & genoux', category: 'Clinch' },
    ],
  },
];

function getPeriodStartDayDate(
  todayDayDate: string,
  period: CombatStatsPeriod
): string | undefined {
  if (period === 'all') return undefined;
  const days = period === '7d' ? 6 : period === '30d' ? 29 : 89;
  return shiftDayDate(todayDayDate, -days);
}

function serializeSession(raw: {
  id: string;
  disciplineId: string;
  discipline: { name: string };
  sessionType: CombatSessionType;
  title: string;
  dayDate: string;
  startedAt: Date;
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
  perceivedIntensity: number;
  notes: string | null;
  techniques: Array<{
    id: string;
    techniqueId: string | null;
    techniqueNameSnapshot: string;
    notes: string | null;
  }>;
}): SerializedCombatSession {
  const metrics = computeCombatSessionMetrics({
    roundCount: raw.roundCount,
    roundDurationSec: raw.roundDurationSec,
    restDurationSec: raw.restDurationSec,
  });

  return {
    id: raw.id,
    disciplineId: raw.disciplineId,
    disciplineName: raw.discipline.name,
    sessionType: raw.sessionType as CombatSessionTypeCode,
    title: raw.title,
    dayDate: raw.dayDate,
    startedAt: raw.startedAt.toISOString(),
    roundCount: raw.roundCount,
    roundDurationSec: raw.roundDurationSec,
    restDurationSec: raw.restDurationSec,
    workDurationSec: metrics.workDurationSec,
    totalRestDurationSec: metrics.totalRestDurationSec,
    totalDurationSec: metrics.totalDurationSec,
    perceivedIntensity: raw.perceivedIntensity,
    notes: raw.notes,
    techniques: raw.techniques.map((t) => ({
      id: t.id,
      techniqueId: t.techniqueId,
      name: t.techniqueNameSnapshot,
      notes: t.notes,
    })),
  };
}

export function createCombatService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  /**
   * Initialise les 3 disciplines de base (Boxe anglaise, Kickboxing, Muay Thaï)
   * et leurs techniques initiales lors du premier accès de l'utilisateur.
   */
  async function ensureDefaultDisciplines(): Promise<void> {
    const count = await prisma.combatDiscipline.count({ where: { userId } });
    if (count > 0) return;

    for (const def of DEFAULT_DISCIPLINES) {
      const slug = slugifyDisciplineName(def.name);
      try {
        const created = await prisma.combatDiscipline.create({
          data: {
            userId,
            name: def.name,
            slug,
            isDefault: true,
          },
          select: { id: true },
        });

        for (const tech of def.techniques) {
          await prisma.combatTechnique.create({
            data: {
              userId,
              disciplineId: created.id,
              name: tech.name,
              category: tech.category,
            },
          });
        }
      } catch {
        // Ignore race condition si deux requêtes parallèles initialisent en même temps
      }
    }
  }

  return {
    // =========================================================================
    // DISCIPLINES (EXTENSIBLES)
    // =========================================================================
    async listDisciplines(): Promise<SerializedCombatDiscipline[]> {
      await ensureDefaultDisciplines();
      const rows = await prisma.combatDiscipline.findMany({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        include: {
          _count: {
            select: { techniques: true, sessions: true },
          },
        },
      });

      return rows.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        isDefault: d.isDefault,
        techniqueCount: d._count.techniques,
        sessionCount: d._count.sessions,
      }));
    },

    async createDiscipline(
      input: CreateCombatDisciplineInput
    ): Promise<SerializedCombatDiscipline> {
      await ensureDefaultDisciplines();
      const name = input.name.trim();
      const slug = slugifyDisciplineName(name);
      const existing = await prisma.combatDiscipline.findFirst({
        where: { userId, OR: [{ name }, { slug }] },
        select: { id: true },
      });

      if (existing) {
        throw new CombatServiceError(
          `La discipline « ${name} » existe déjà.`,
          409,
          'DISCIPLINE_EXISTS'
        );
      }

      const created = await prisma.combatDiscipline.create({
        data: {
          userId,
          name,
          slug,
          isDefault: false,
        },
      });

      return {
        id: created.id,
        name: created.name,
        slug: created.slug,
        isDefault: created.isDefault,
        techniqueCount: 0,
        sessionCount: 0,
      };
    },

    async updateDiscipline(
      disciplineId: string,
      name: string
    ): Promise<SerializedCombatDiscipline | null> {
      const existing = await prisma.combatDiscipline.findFirst({
        where: { id: disciplineId, userId },
        select: { id: true },
      });
      if (!existing) return null;

      const trimmed = name.trim();
      const slug = slugifyDisciplineName(trimmed);
      const dup = await prisma.combatDiscipline.findFirst({
        where: {
          userId,
          id: { not: disciplineId },
          OR: [{ name: trimmed }, { slug }],
        },
        select: { id: true },
      });
      if (dup) {
        throw new CombatServiceError(
          `La discipline « ${trimmed} » existe déjà.`,
          409,
          'DISCIPLINE_EXISTS'
        );
      }

      const updated = await prisma.combatDiscipline.update({
        where: { id: disciplineId },
        data: {
          name: trimmed,
          slug,
        },
        include: {
          _count: { select: { techniques: true, sessions: true } },
        },
      });

      return {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        isDefault: updated.isDefault,
        techniqueCount: updated._count.techniques,
        sessionCount: updated._count.sessions,
      };
    },

    async deleteDiscipline(disciplineId: string): Promise<boolean> {
      const existing = await prisma.combatDiscipline.findFirst({
        where: { id: disciplineId, userId },
        include: { _count: { select: { sessions: true } } },
      });
      if (!existing) return false;

      if (existing._count.sessions > 0) {
        throw new CombatServiceError(
          'Impossible de supprimer une discipline associée à des séances existantes.',
          409,
          'DISCIPLINE_IN_USE'
        );
      }

      await prisma.combatDiscipline.delete({ where: { id: existing.id } });
      return true;
    },

    // =========================================================================
    // TECHNIQUES (CATALOGUE EXTENSIBLE)
    // =========================================================================
    async listTechniques(
      disciplineId?: string
    ): Promise<SerializedCombatTechnique[]> {
      await ensureDefaultDisciplines();
      const rows = await prisma.combatTechnique.findMany({
        where: {
          userId,
          ...(disciplineId ? { disciplineId } : {}),
        },
        orderBy: [{ discipline: { name: 'asc' } }, { name: 'asc' }],
        include: {
          discipline: { select: { name: true } },
        },
      });

      return rows.map((t) => ({
        id: t.id,
        disciplineId: t.disciplineId,
        disciplineName: t.discipline.name,
        name: t.name,
        category: t.category,
        notes: t.notes,
      }));
    },

    async createTechnique(
      input: CreateCombatTechniqueInput
    ): Promise<SerializedCombatTechnique> {
      const discipline = await prisma.combatDiscipline.findFirst({
        where: { id: input.disciplineId, userId },
        select: { id: true, name: true },
      });
      if (!discipline) {
        throw new CombatServiceError(
          'Discipline introuvable.',
          404,
          'DISCIPLINE_NOT_FOUND'
        );
      }

      const name = input.name.trim();
      const dup = await prisma.combatTechnique.findFirst({
        where: { userId, disciplineId: discipline.id, name },
        select: { id: true },
      });
      if (dup) {
        throw new CombatServiceError(
          `La technique « ${name} » existe déjà pour ${discipline.name}.`,
          409,
          'TECHNIQUE_EXISTS'
        );
      }

      const created = await prisma.combatTechnique.create({
        data: {
          userId,
          disciplineId: discipline.id,
          name,
          category: input.category?.trim() || null,
          notes: input.notes?.trim() || null,
        },
      });

      return {
        id: created.id,
        disciplineId: created.disciplineId,
        disciplineName: discipline.name,
        name: created.name,
        category: created.category,
        notes: created.notes,
      };
    },

    async updateTechnique(
      techniqueId: string,
      input: UpdateCombatTechniqueInput
    ): Promise<SerializedCombatTechnique | null> {
      const existing = await prisma.combatTechnique.findFirst({
        where: { id: techniqueId, userId },
        include: { discipline: { select: { name: true } } },
      });
      if (!existing) return null;

      const nextName = input.name ? input.name.trim() : existing.name;
      if (nextName !== existing.name) {
        const dup = await prisma.combatTechnique.findFirst({
          where: {
            userId,
            disciplineId: existing.disciplineId,
            name: nextName,
            id: { not: techniqueId },
          },
          select: { id: true },
        });
        if (dup) {
          throw new CombatServiceError(
            `La technique « ${nextName} » existe déjà pour cette discipline.`,
            409,
            'TECHNIQUE_EXISTS'
          );
        }
      }

      const updated = await prisma.combatTechnique.update({
        where: { id: existing.id },
        data: {
          name: nextName,
          category:
            input.category !== undefined
              ? input.category?.trim() || null
              : existing.category,
          notes:
            input.notes !== undefined
              ? input.notes?.trim() || null
              : existing.notes,
        },
      });

      return {
        id: updated.id,
        disciplineId: updated.disciplineId,
        disciplineName: existing.discipline.name,
        name: updated.name,
        category: updated.category,
        notes: updated.notes,
      };
    },

    async deleteTechnique(techniqueId: string): Promise<boolean> {
      const existing = await prisma.combatTechnique.findFirst({
        where: { id: techniqueId, userId },
        select: { id: true },
      });
      if (!existing) return false;

      // Grâce à `onDelete: SetNull`, les `CombatSessionTechnique` conservent leur `techniqueNameSnapshot`
      await prisma.combatTechnique.delete({ where: { id: existing.id } });
      return true;
    },

    // =========================================================================
    // SÉANCES DE COMBAT & STATISTIQUES
    // =========================================================================
    async createSession(
      input: CreateCombatSessionInput,
      now: Date = new Date()
    ): Promise<SerializedCombatSession> {
      const discipline = await prisma.combatDiscipline.findFirst({
        where: { id: input.disciplineId, userId },
        select: { id: true, name: true },
      });
      if (!discipline) {
        throw new CombatServiceError(
          'Discipline introuvable.',
          404,
          'DISCIPLINE_NOT_FOUND'
        );
      }

      const goals = await goalsService.getGoals();
      const dayDate = input.dayDate ?? getDayDateForInstant(now, goals.timezone);

      const uniqueTechIds = Array.from(new Set(input.techniqueIds ?? []));
      const validTechniques =
        uniqueTechIds.length > 0
          ? await prisma.combatTechnique.findMany({
              where: {
                userId,
                id: { in: uniqueTechIds },
              },
              select: { id: true, name: true },
            })
          : [];

      const created = await prisma.combatSession.create({
        data: {
          userId,
          disciplineId: discipline.id,
          sessionType: input.sessionType as CombatSessionType,
          title: input.title.trim(),
          dayDate,
          startedAt: now,
          roundCount: input.roundCount,
          roundDurationSec: input.roundDurationSec,
          restDurationSec: input.restDurationSec,
          perceivedIntensity: input.perceivedIntensity,
          notes: input.notes?.trim() || null,
          techniques:
            validTechniques.length > 0
              ? {
                  create: validTechniques.map((t) => ({
                    techniqueId: t.id,
                    techniqueNameSnapshot: t.name,
                  })),
                }
              : undefined,
        },
        include: {
          discipline: { select: { name: true } },
          techniques: { orderBy: { createdAt: 'asc' } },
        },
      });

      return serializeSession(created);
    },

    async getSession(sessionId: string): Promise<SerializedCombatSession | null> {
      const row = await prisma.combatSession.findFirst({
        where: { id: sessionId, userId },
        include: {
          discipline: { select: { name: true } },
          techniques: { orderBy: { createdAt: 'asc' } },
        },
      });
      return row ? serializeSession(row) : null;
    },

    async updateSession(
      sessionId: string,
      input: UpdateCombatSessionInput
    ): Promise<SerializedCombatSession | null> {
      const existing = await prisma.combatSession.findFirst({
        where: { id: sessionId, userId },
        select: { id: true },
      });
      if (!existing) return null;

      if (input.techniqueIds !== undefined) {
        const uniqueTechIds = Array.from(new Set(input.techniqueIds));
        const validTechniques =
          uniqueTechIds.length > 0
            ? await prisma.combatTechnique.findMany({
                where: { userId, id: { in: uniqueTechIds } },
                select: { id: true, name: true },
              })
            : [];

        await prisma.combatSessionTechnique.deleteMany({
          where: { sessionId: existing.id },
        });
        if (validTechniques.length > 0) {
          await prisma.combatSessionTechnique.createMany({
            data: validTechniques.map((t) => ({
              sessionId: existing.id,
              techniqueId: t.id,
              techniqueNameSnapshot: t.name,
            })),
          });
        }
      }

      const updated = await prisma.combatSession.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.sessionType !== undefined
            ? { sessionType: input.sessionType as CombatSessionType }
            : {}),
          ...(input.roundCount !== undefined
            ? { roundCount: input.roundCount }
            : {}),
          ...(input.roundDurationSec !== undefined
            ? { roundDurationSec: input.roundDurationSec }
            : {}),
          ...(input.restDurationSec !== undefined
            ? { restDurationSec: input.restDurationSec }
            : {}),
          ...(input.perceivedIntensity !== undefined
            ? { perceivedIntensity: input.perceivedIntensity }
            : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes?.trim() || null }
            : {}),
        },
        include: {
          discipline: { select: { name: true } },
          techniques: { orderBy: { createdAt: 'asc' } },
        },
      });

      return serializeSession(updated);
    },

    async deleteSession(sessionId: string): Promise<boolean> {
      const existing = await prisma.combatSession.findFirst({
        where: { id: sessionId, userId },
        select: { id: true },
      });
      if (!existing) return false;
      await prisma.combatSession.delete({ where: { id: existing.id } });
      return true;
    },

    async getOverview(
      options?: {
        period?: CombatStatsPeriod;
        disciplineId?: string;
        sessionType?: CombatSessionTypeCode;
      },
      now: Date = new Date()
    ): Promise<CombatOverview> {
      await ensureDefaultDisciplines();
      const period = options?.period ?? '30d';
      const goals = await goalsService.getGoals();
      const todayDayDate = getDayDateForInstant(now, goals.timezone);
      const startDayDate = getPeriodStartDayDate(todayDayDate, period);

      const [disciplines, techniques, rawSessions] = await Promise.all([
        this.listDisciplines(),
        this.listTechniques(),
        prisma.combatSession.findMany({
          where: {
            userId,
            ...(startDayDate ? { dayDate: { gte: startDayDate } } : {}),
            ...(options?.disciplineId
              ? { disciplineId: options.disciplineId }
              : {}),
            ...(options?.sessionType
              ? { sessionType: options.sessionType as CombatSessionType }
              : {}),
          },
          orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
          include: {
            discipline: { select: { name: true } },
            techniques: { orderBy: { createdAt: 'asc' } },
          },
        }),
      ]);

      const sessions = rawSessions.map(serializeSession);
      const stats = aggregateCombatStats(
        sessions.map((s) => ({
          disciplineId: s.disciplineId,
          disciplineName: s.disciplineName,
          sessionType: s.sessionType,
          roundCount: s.roundCount,
          roundDurationSec: s.roundDurationSec,
          restDurationSec: s.restDurationSec,
          perceivedIntensity: s.perceivedIntensity,
        }))
      );

      return {
        todayDayDate,
        timezone: goals.timezone,
        period,
        disciplines,
        techniques,
        sessions,
        stats,
      };
    },
  };
}
