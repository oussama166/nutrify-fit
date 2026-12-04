import {
  ChallengeMetricType,
  ChallengeStatus,
  JourneyStatus,
  JourneyStepStatus,
  type PrismaClient,
} from '@/generated/prisma/client';
import {
  canTransitionChallengeStatus,
  CHALLENGE_BOUNDS,
  CHALLENGE_METRIC_DEFAULT_UNITS,
  computeChallengeProgress,
  computeJourneyProgress,
  enumerateDayRange,
  resolveJourneyStatusAfterStepChange,
  validateChallengeBounds,
  type ChallengeMetricTypeCode,
  type ChallengeProgressSummary,
  type ChallengeStatusCode,
  type JourneyProgressSummary,
  type JourneyStatusCode,
  type JourneyStepStatusCode,
} from '@/lib/domain/challenges';
import { getDayDateForInstant } from '@/lib/domain/date';
import { createGoalsService } from '@/lib/services/goals-service';
import type {
  CreateChallengeInput,
  CreateChallengeLogInput,
  CreateJourneyInput,
  CreateJourneyStepInput,
  UpdateChallengeInput,
  UpdateJourneyInput,
  UpdateJourneyStepInput,
} from '@/lib/validation/challenges';

export class ChallengeServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = 'CHALLENGE_ERROR') {
    super(message);
    this.name = 'ChallengeServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface SerializedChallengeLog {
  id: string;
  challengeId: string;
  dayDate: string;
  value: number;
  notes: string | null;
  loggedAt: string;
}

export interface ChallengeDayCell {
  dayDate: string;
  value: number;
  achieved: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface SerializedChallenge {
  id: string;
  title: string;
  description: string | null;
  metricType: ChallengeMetricTypeCode;
  targetValue: number;
  dailyThreshold: number | null;
  unit: string;
  startDate: string;
  endDate: string;
  status: ChallengeStatusCode;
  completedAt: string | null;
  createdAt: string;
  progress: ChallengeProgressSummary;
  todayValue: number;
  dailyBreakdown: ChallengeDayCell[];
  logs: SerializedChallengeLog[];
}

export interface SerializedJourneyStep {
  id: string;
  journeyId: string;
  orderIndex: number;
  title: string;
  description: string | null;
  status: JourneyStepStatusCode;
  completedAt: string | null;
  notes: string | null;
}

export interface SerializedJourney {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: JourneyStatusCode;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  steps: SerializedJourneyStep[];
  progress: JourneyProgressSummary;
}

export interface ChallengesHubOverview {
  todayDayDate: string;
  timezone: string;
  dailyWaterTargetMl: number;
  summary: {
    activeChallenges: number;
    completedChallenges: number;
    activeJourneys: number;
    completedJourneys: number;
    completedSteps: number;
  };
  challenges: SerializedChallenge[];
  journeys: SerializedJourney[];
}

export function createChallengeService(prisma: PrismaClient, userId: string) {
  async function getUserContext(now: Date = new Date()) {
    const goals = await createGoalsService(prisma, userId).getGoals();
    const todayDayDate = getDayDateForInstant(now, goals.timezone);
    return {
      timezone: goals.timezone,
      dailyWaterTargetMl: goals.dailyWaterTargetMl,
      todayDayDate,
    };
  }

  async function hydrateChallenge(
    row: {
      id: string;
      title: string;
      description: string | null;
      metricType: ChallengeMetricType;
      targetValue: number;
      dailyThreshold: number | null;
      unit: string;
      startDate: string;
      endDate: string;
      status: ChallengeStatus;
      completedAt: Date | null;
      createdAt: Date;
      logs: Array<{
        id: string;
        challengeId: string;
        dayDate: string;
        value: number;
        notes: string | null;
        loggedAt: Date;
      }>;
    },
    ctx: { todayDayDate: string; dailyWaterTargetMl: number }
  ): Promise<SerializedChallenge> {
    const metricType = row.metricType as ChallengeMetricTypeCode;
    const days = enumerateDayRange(row.startDate, row.endDate);
    const dayValues = new Map<string, number>();

    let currentValue = 0;

    if (metricType === 'WATER_DAYS') {
      const threshold =
        row.dailyThreshold ??
        ctx.dailyWaterTargetMl ??
        CHALLENGE_BOUNDS.defaultWaterDailyMl;
      const entries = await prisma.waterEntry.findMany({
        where: {
          userId,
          dayDate: { gte: row.startDate, lte: row.endDate },
        },
        select: { dayDate: true, amountMl: true },
      });
      for (const e of entries) {
        dayValues.set(e.dayDate, (dayValues.get(e.dayDate) ?? 0) + e.amountMl);
      }
      for (const day of days) {
        if ((dayValues.get(day) ?? 0) >= threshold) {
          currentValue += 1;
        }
      }
    } else if (metricType === 'MEAL_DAYS') {
      const entries = await prisma.foodEntry.findMany({
        where: {
          userId,
          meal: {
            dayDate: { gte: row.startDate, lte: row.endDate },
          },
        },
        select: { meal: { select: { dayDate: true } } },
      });
      for (const e of entries) {
        const d = e.meal.dayDate;
        dayValues.set(d, (dayValues.get(d) ?? 0) + 1);
      }
      for (const day of days) {
        if ((dayValues.get(day) ?? 0) >= 1) {
          currentValue += 1;
        }
      }
    } else if (metricType === 'WORKOUT_SESSIONS') {
      const workouts = await prisma.workout.findMany({
        where: {
          userId,
          dayDate: { gte: row.startDate, lte: row.endDate },
        },
        select: { dayDate: true },
      });
      for (const w of workouts) {
        dayValues.set(w.dayDate, (dayValues.get(w.dayDate) ?? 0) + 1);
      }
      currentValue = workouts.length;
    } else if (metricType === 'COMBAT_SESSIONS') {
      const sessions = await prisma.combatSession.findMany({
        where: {
          userId,
          dayDate: { gte: row.startDate, lte: row.endDate },
        },
        select: { dayDate: true },
      });
      for (const s of sessions) {
        dayValues.set(s.dayDate, (dayValues.get(s.dayDate) ?? 0) + 1);
      }
      currentValue = sessions.length;
    } else {
      // MANUAL_COUNT : somme des ChallengeLog dans la fenêtre (ou tous les logs du défi)
      for (const log of row.logs) {
        dayValues.set(log.dayDate, (dayValues.get(log.dayDate) ?? 0) + log.value);
        currentValue += log.value;
      }
    }

    const effectiveThreshold =
      metricType === 'WATER_DAYS'
        ? (row.dailyThreshold ??
          ctx.dailyWaterTargetMl ??
          CHALLENGE_BOUNDS.defaultWaterDailyMl)
        : 1;

    const dailyBreakdown: ChallengeDayCell[] = days.map((dayDate) => {
      const val = Math.round((dayValues.get(dayDate) ?? 0) * 100) / 100;
      return {
        dayDate,
        value: val,
        achieved: val >= effectiveThreshold,
        isToday: dayDate === ctx.todayDayDate,
        isFuture: dayDate > ctx.todayDayDate,
      };
    });

    const progress = computeChallengeProgress({
      currentValue,
      targetValue: row.targetValue,
      startDate: row.startDate,
      endDate: row.endDate,
      todayDayDate: ctx.todayDayDate,
    });

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      metricType,
      targetValue: row.targetValue,
      dailyThreshold: row.dailyThreshold,
      unit: row.unit,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status as ChallengeStatusCode,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      progress,
      todayValue: Math.round((dayValues.get(ctx.todayDayDate) ?? 0) * 100) / 100,
      dailyBreakdown,
      logs: row.logs.map((l) => ({
        id: l.id,
        challengeId: l.challengeId,
        dayDate: l.dayDate,
        value: l.value,
        notes: l.notes,
        loggedAt: l.loggedAt.toISOString(),
      })),
    };
  }

  function serializeJourney(row: {
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    status: JourneyStatus;
    startedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    steps: Array<{
      id: string;
      journeyId: string;
      orderIndex: number;
      title: string;
      description: string | null;
      status: JourneyStepStatus;
      completedAt: Date | null;
      notes: string | null;
    }>;
  }): SerializedJourney {
    const steps: SerializedJourneyStep[] = row.steps.map((s) => ({
      id: s.id,
      journeyId: s.journeyId,
      orderIndex: s.orderIndex,
      title: s.title,
      description: s.description,
      status: s.status as JourneyStepStatusCode,
      completedAt: s.completedAt ? s.completedAt.toISOString() : null,
      notes: s.notes,
    }));

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      status: row.status as JourneyStatusCode,
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      steps,
      progress: computeJourneyProgress(steps),
    };
  }

  return {
    // =========================================================================
    // CHALLENGES
    // =========================================================================

    async listChallenges(
      statusFilter?: ChallengeStatusCode,
      now: Date = new Date()
    ): Promise<SerializedChallenge[]> {
      const ctx = await getUserContext(now);
      const rows = await prisma.challenge.findMany({
        where: {
          userId,
          ...(statusFilter ? { status: statusFilter as ChallengeStatus } : {}),
        },
        orderBy: [{ createdAt: 'desc' }],
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });

      return Promise.all(rows.map((r) => hydrateChallenge(r, ctx)));
    },

    async getChallenge(
      challengeId: string,
      now: Date = new Date()
    ): Promise<SerializedChallenge | null> {
      const ctx = await getUserContext(now);
      const row = await prisma.challenge.findFirst({
        where: { id: challengeId, userId },
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });
      if (!row) return null;
      return hydrateChallenge(row, ctx);
    },

    async createChallenge(
      input: CreateChallengeInput,
      now: Date = new Date()
    ): Promise<SerializedChallenge> {
      const ctx = await getUserContext(now);
      const boundsError = validateChallengeBounds({
        metricType: input.metricType,
        targetValue: input.targetValue,
        dailyThreshold: input.dailyThreshold,
        startDate: input.startDate,
        endDate: input.endDate,
      });
      if (boundsError) {
        throw new ChallengeServiceError(boundsError, 400, 'INVALID_BOUNDS');
      }

      const unit =
        input.unit?.trim() || CHALLENGE_METRIC_DEFAULT_UNITS[input.metricType];

      const dailyThreshold =
        input.metricType === 'WATER_DAYS'
          ? (input.dailyThreshold ?? ctx.dailyWaterTargetMl)
          : null;

      const created = await prisma.challenge.create({
        data: {
          userId,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          metricType: input.metricType as ChallengeMetricType,
          targetValue: input.targetValue,
          dailyThreshold,
          unit,
          startDate: input.startDate,
          endDate: input.endDate,
          status: (input.status ?? 'ACTIVE') as ChallengeStatus,
        },
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });

      return hydrateChallenge(created, ctx);
    },

    async updateChallenge(
      challengeId: string,
      input: UpdateChallengeInput,
      now: Date = new Date()
    ): Promise<SerializedChallenge | null> {
      const existing = await prisma.challenge.findFirst({
        where: { id: challengeId, userId },
      });
      if (!existing) return null;

      const nextStartDate = input.startDate ?? existing.startDate;
      const nextEndDate = input.endDate ?? existing.endDate;
      const nextTargetValue = input.targetValue ?? existing.targetValue;
      const nextDailyThreshold =
        input.dailyThreshold !== undefined
          ? input.dailyThreshold
          : existing.dailyThreshold;

      const boundsError = validateChallengeBounds({
        metricType: existing.metricType as ChallengeMetricTypeCode,
        targetValue: nextTargetValue,
        dailyThreshold: nextDailyThreshold,
        startDate: nextStartDate,
        endDate: nextEndDate,
      });
      if (boundsError) {
        throw new ChallengeServiceError(boundsError, 400, 'INVALID_BOUNDS');
      }

      const currentStatus = existing.status as ChallengeStatusCode;
      const nextStatus = (input.status ?? currentStatus) as ChallengeStatusCode;
      if (!canTransitionChallengeStatus(currentStatus, nextStatus)) {
        throw new ChallengeServiceError(
          `Transition de statut non autorisée (${currentStatus} → ${nextStatus}).`,
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }

      let nextCompletedAt = existing.completedAt;
      if (nextStatus === 'COMPLETED' && currentStatus !== 'COMPLETED') {
        nextCompletedAt = now;
      } else if (nextStatus !== 'COMPLETED') {
        nextCompletedAt = null;
      }

      const updated = await prisma.challenge.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
          targetValue: nextTargetValue,
          dailyThreshold: nextDailyThreshold,
          ...(input.unit !== undefined ? { unit: input.unit.trim() } : {}),
          startDate: nextStartDate,
          endDate: nextEndDate,
          status: nextStatus as ChallengeStatus,
          completedAt: nextCompletedAt,
        },
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });

      const ctx = await getUserContext(now);
      return hydrateChallenge(updated, ctx);
    },

    async deleteChallenge(challengeId: string): Promise<boolean> {
      const existing = await prisma.challenge.findFirst({
        where: { id: challengeId, userId },
        select: { id: true },
      });
      if (!existing) return false;
      await prisma.challenge.delete({ where: { id: existing.id } });
      return true;
    },

    async addChallengeLog(
      challengeId: string,
      input: CreateChallengeLogInput,
      now: Date = new Date()
    ): Promise<SerializedChallenge | null> {
      const ctx = await getUserContext(now);
      const challenge = await prisma.challenge.findFirst({
        where: { id: challengeId, userId },
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });
      if (!challenge) return null;

      if (challenge.status === 'ABANDONED') {
        throw new ChallengeServiceError(
          'Réactivez le challenge avant d’enregistrer une progression.',
          400,
          'CHALLENGE_ABANDONED'
        );
      }

      const dayDate = input.dayDate ?? ctx.todayDayDate;

      await prisma.challengeLog.create({
        data: {
          userId,
          challengeId: challenge.id,
          dayDate,
          value: input.value,
          notes: input.notes?.trim() || null,
          loggedAt: now,
        },
      });

      // Recharge le challenge avec le nouveau log
      const reloaded = await prisma.challenge.findFirst({
        where: { id: challenge.id, userId },
        include: {
          logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
        },
      });
      if (!reloaded) return null;

      const hydrated = await hydrateChallenge(reloaded, ctx);

      // Si le défi est actif et atteint la cible via un log manuel -> passage auto COMPLETED
      if (
        reloaded.status === 'ACTIVE' &&
        reloaded.metricType === 'MANUAL_COUNT' &&
        hydrated.progress.isTargetReached
      ) {
        const completed = await prisma.challenge.update({
          where: { id: reloaded.id },
          data: { status: 'COMPLETED', completedAt: now },
          include: {
            logs: { orderBy: [{ dayDate: 'desc' }, { loggedAt: 'desc' }] },
          },
        });
        return hydrateChallenge(completed, ctx);
      }

      return hydrated;
    },

    async deleteChallengeLog(
      challengeId: string,
      logId: string,
      now: Date = new Date()
    ): Promise<SerializedChallenge | null> {
      const existingLog = await prisma.challengeLog.findFirst({
        where: { id: logId, challengeId, userId },
        select: { id: true },
      });
      if (!existingLog) return null;

      await prisma.challengeLog.delete({ where: { id: existingLog.id } });
      return this.getChallenge(challengeId, now);
    },

    // =========================================================================
    // JOURNEYS (PARCOURS DE PROGRESSION EN ÉTAPES)
    // =========================================================================

    async listJourneys(): Promise<SerializedJourney[]> {
      const rows = await prisma.journey.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }],
        include: {
          steps: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
        },
      });
      return rows.map(serializeJourney);
    },

    async getJourney(journeyId: string): Promise<SerializedJourney | null> {
      const row = await prisma.journey.findFirst({
        where: { id: journeyId, userId },
        include: {
          steps: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
        },
      });
      return row ? serializeJourney(row) : null;
    },

    async createJourney(
      input: CreateJourneyInput,
      now: Date = new Date()
    ): Promise<SerializedJourney> {
      const status = (input.status ?? 'ACTIVE') as JourneyStatus;
      const created = await prisma.journey.create({
        data: {
          userId,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          category: input.category?.trim() || null,
          status,
          startedAt: status === 'ACTIVE' ? now : null,
          steps: {
            create: input.steps.map((step, index) => ({
              userId,
              orderIndex: index,
              title: step.title.trim(),
              description: step.description?.trim() || null,
              status: index === 0 && status === 'ACTIVE' ? 'IN_PROGRESS' : 'TODO',
            })),
          },
        },
        include: {
          steps: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
        },
      });

      return serializeJourney(created);
    },

    async updateJourney(
      journeyId: string,
      input: UpdateJourneyInput,
      now: Date = new Date()
    ): Promise<SerializedJourney | null> {
      const existing = await prisma.journey.findFirst({
        where: { id: journeyId, userId },
      });
      if (!existing) return null;

      const nextStatus = (input.status ?? existing.status) as JourneyStatus;
      const nextStartedAt =
        existing.startedAt ?? (nextStatus === 'ACTIVE' ? now : null);
      const nextCompletedAt =
        nextStatus === 'COMPLETED'
          ? (existing.completedAt ?? now)
          : null;

      const updated = await prisma.journey.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
          ...(input.category !== undefined
            ? { category: input.category?.trim() || null }
            : {}),
          status: nextStatus,
          startedAt: nextStartedAt,
          completedAt: nextCompletedAt,
        },
        include: {
          steps: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
        },
      });

      return serializeJourney(updated);
    },

    async deleteJourney(journeyId: string): Promise<boolean> {
      const existing = await prisma.journey.findFirst({
        where: { id: journeyId, userId },
        select: { id: true },
      });
      if (!existing) return false;
      await prisma.journey.delete({ where: { id: existing.id } });
      return true;
    },

    async addJourneyStep(
      journeyId: string,
      input: CreateJourneyStepInput,
      now: Date = new Date()
    ): Promise<SerializedJourney | null> {
      const journey = await prisma.journey.findFirst({
        where: { id: journeyId, userId },
        include: {
          steps: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
        },
      });
      if (!journey) return null;
      if (journey.steps.length >= 20) {
        throw new ChallengeServiceError(
          'Un parcours est limité à 20 étapes.',
          400,
          'STEP_LIMIT_REACHED'
        );
      }

      const nextOrderIndex =
        journey.steps.length > 0
          ? journey.steps[journey.steps.length - 1].orderIndex + 1
          : 0;

      await prisma.journeyStep.create({
        data: {
          userId,
          journeyId: journey.id,
          orderIndex: nextOrderIndex,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          status: 'TODO',
        },
      });

      // Si le parcours était terminé, l'ajout d'une étape TODO le repasse actif
      if (journey.status === 'COMPLETED') {
        await prisma.journey.update({
          where: { id: journey.id },
          data: { status: 'ACTIVE', completedAt: null, startedAt: journey.startedAt ?? now },
        });
      }

      return this.getJourney(journey.id);
    },

    async updateJourneyStep(
      journeyId: string,
      stepId: string,
      input: UpdateJourneyStepInput,
      now: Date = new Date()
    ): Promise<SerializedJourney | null> {
      const step = await prisma.journeyStep.findFirst({
        where: { id: stepId, journeyId, userId },
        include: { journey: true },
      });
      if (!step) return null;

      const nextStepStatus = (input.status ?? step.status) as JourneyStepStatus;
      let nextStepCompletedAt = step.completedAt;
      if (nextStepStatus === 'COMPLETED' && step.status !== 'COMPLETED') {
        nextStepCompletedAt = now;
      } else if (nextStepStatus !== 'COMPLETED') {
        nextStepCompletedAt = null;
      }

      await prisma.journeyStep.update({
        where: { id: step.id },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes?.trim() || null }
            : {}),
          status: nextStepStatus,
          completedAt: nextStepCompletedAt,
        },
      });

      // Recalcule la progression globale du parcours et son statut
      const allSteps = await prisma.journeyStep.findMany({
        where: { journeyId, userId },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      });

      const progress = computeJourneyProgress(
        allSteps.map((s) => ({ status: s.status as JourneyStepStatusCode }))
      );
      const resolved = resolveJourneyStatusAfterStepChange(
        step.journey.status as JourneyStatusCode,
        progress,
        now
      );

      // Si l'étape validée était en cours et qu'une étape suivante TODO existe, la passer en IN_PROGRESS pour guider l'utilisateur
      if (
        nextStepStatus === 'COMPLETED' &&
        !progress.allDone &&
        !allSteps.some((s) => s.status === 'IN_PROGRESS')
      ) {
        const nextTodo = allSteps.find((s) => s.status === 'TODO');
        if (nextTodo) {
          await prisma.journeyStep.update({
            where: { id: nextTodo.id },
            data: { status: 'IN_PROGRESS' },
          });
        }
      }

      await prisma.journey.update({
        where: { id: journeyId },
        data: {
          status: resolved.status as JourneyStatus,
          startedAt:
            step.journey.startedAt ??
            (resolved.status === 'ACTIVE' || resolved.status === 'COMPLETED'
              ? now
              : null),
          completedAt: resolved.completedAt,
        },
      });

      return this.getJourney(journeyId);
    },

    async deleteJourneyStep(
      journeyId: string,
      stepId: string,
      now: Date = new Date()
    ): Promise<SerializedJourney | null> {
      const step = await prisma.journeyStep.findFirst({
        where: { id: stepId, journeyId, userId },
        include: { journey: true },
      });
      if (!step) return null;

      await prisma.journeyStep.delete({ where: { id: step.id } });

      const remaining = await prisma.journeyStep.findMany({
        where: { journeyId, userId },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      });

      const progress = computeJourneyProgress(
        remaining.map((s) => ({ status: s.status as JourneyStepStatusCode }))
      );
      const resolved = resolveJourneyStatusAfterStepChange(
        step.journey.status as JourneyStatusCode,
        progress,
        now
      );

      await prisma.journey.update({
        where: { id: journeyId },
        data: {
          status: resolved.status as JourneyStatus,
          completedAt: resolved.completedAt,
        },
      });

      return this.getJourney(journeyId);
    },

    // =========================================================================
    // VUE HUB COMBINÉE
    // =========================================================================

    async getHubOverview(now: Date = new Date()): Promise<ChallengesHubOverview> {
      const ctx = await getUserContext(now);
      const [challenges, journeys] = await Promise.all([
        this.listChallenges(undefined, now),
        this.listJourneys(),
      ]);

      const activeChallenges = challenges.filter(
        (c) => c.status === 'ACTIVE'
      ).length;
      const completedChallenges = challenges.filter(
        (c) => c.status === 'COMPLETED'
      ).length;
      const activeJourneys = journeys.filter(
        (j) => j.status === 'ACTIVE'
      ).length;
      const completedJourneys = journeys.filter(
        (j) => j.status === 'COMPLETED'
      ).length;
      const completedSteps = journeys.reduce(
        (sum, j) => sum + j.progress.completedSteps,
        0
      );

      return {
        todayDayDate: ctx.todayDayDate,
        timezone: ctx.timezone,
        dailyWaterTargetMl: ctx.dailyWaterTargetMl,
        summary: {
          activeChallenges,
          completedChallenges,
          activeJourneys,
          completedJourneys,
          completedSteps,
        },
        challenges,
        journeys,
      };
    },
  };
}
