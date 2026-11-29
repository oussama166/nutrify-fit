import type {
  Exercise,
  ExerciseType,
  PrismaClient,
} from '@/generated/prisma/client';
import {
  computeEntryVolumeKg,
  summarizeWorkoutEntries,
  type ExerciseTypeCode,
  type WorkoutComputedSummary,
} from '@/lib/domain/workout';
import { getDayDateForInstant, shiftDayDate } from '@/lib/domain/date';
import { createGoalsService } from './goals-service';
import type {
  CreateExercisePayload,
  CreateWorkoutPayload,
  UpdateExercisePayload,
  UpdateWorkoutPayload,
} from '@/lib/validation/workout';

export class ExerciseNotFoundError extends Error {
  readonly code = 'EXERCISE_NOT_FOUND';
  constructor() {
    super('Exercice introuvable.');
    this.name = 'ExerciseNotFoundError';
  }
}

export class ExerciseAlreadyExistsError extends Error {
  readonly code = 'EXERCISE_ALREADY_EXISTS';
  constructor(name: string) {
    super(`Un exercice nommé « ${name} » existe déjà dans votre bibliothèque.`);
    this.name = 'ExerciseAlreadyExistsError';
  }
}

export class WorkoutNotFoundError extends Error {
  readonly code = 'WORKOUT_NOT_FOUND';
  constructor() {
    super('Séance introuvable.');
    this.name = 'WorkoutNotFoundError';
  }
}

export interface SerializedExercise {
  id: string;
  name: string;
  type: ExerciseTypeCode;
  muscleGroup: string | null;
  defaultUnit: string | null;
  notes: string | null;
  isFavorite: boolean;
}

export interface SerializedWorkoutEntry {
  id: string;
  exerciseId: string | null;
  exerciseNameSnapshot: string;
  exerciseType: ExerciseTypeCode;
  orderIndex: number;
  sets: number | null;
  reps: number | null;
  loadKg: number | null;
  durationSec: number | null;
  distanceKm: number | null;
  volumeKg: number | null;
  notes: string | null;
}

export interface SerializedWorkout {
  id: string;
  title: string;
  category: ExerciseTypeCode;
  dayDate: string;
  startedAt: string;
  durationMin: number | null;
  notes: string | null;
  entries: SerializedWorkoutEntry[];
  summary: WorkoutComputedSummary;
}

export interface WorkoutsOverview {
  todayDayDate: string;
  timezone: string;
  weeklyTarget: number;
  weeklyCompleted: number;
  monthlyCompleted: number;
  monthlyDurationMin: number;
  monthlyVolumeKg: number;
  workouts: SerializedWorkout[];
}

function serializeExercise(ex: Exercise): SerializedExercise {
  return {
    id: ex.id,
    name: ex.name,
    type: ex.type as ExerciseTypeCode,
    muscleGroup: ex.muscleGroup,
    defaultUnit: ex.defaultUnit,
    notes: ex.notes,
    isFavorite: ex.isFavorite,
  };
}

function serializeWorkout(raw: {
  id: string;
  title: string;
  category: ExerciseType;
  dayDate: string;
  startedAt: Date;
  durationMin: number | null;
  notes: string | null;
  entries: Array<{
    id: string;
    exerciseId: string | null;
    exerciseNameSnapshot: string;
    exerciseType: ExerciseType;
    orderIndex: number;
    sets: number | null;
    reps: number | null;
    loadKg: number | null;
    durationSec: number | null;
    distanceKm: number | null;
    notes: string | null;
  }>;
}): SerializedWorkout {
  const entries: SerializedWorkoutEntry[] = raw.entries.map((e) => {
    const type = e.exerciseType as ExerciseTypeCode;
    return {
      id: e.id,
      exerciseId: e.exerciseId,
      exerciseNameSnapshot: e.exerciseNameSnapshot,
      exerciseType: type,
      orderIndex: e.orderIndex,
      sets: e.sets,
      reps: e.reps,
      loadKg: e.loadKg,
      durationSec: e.durationSec,
      distanceKm: e.distanceKm,
      volumeKg: computeEntryVolumeKg({
        exerciseType: type,
        sets: e.sets,
        reps: e.reps,
        loadKg: e.loadKg,
      }),
      notes: e.notes,
    };
  });

  return {
    id: raw.id,
    title: raw.title,
    category: raw.category as ExerciseTypeCode,
    dayDate: raw.dayDate,
    startedAt: raw.startedAt.toISOString(),
    durationMin: raw.durationMin,
    notes: raw.notes,
    entries,
    summary: summarizeWorkoutEntries(entries),
  };
}

export function createWorkoutService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    // =========================================================================
    // EXERCISES CRUD
    // =========================================================================
    async listExercises(filters?: {
      search?: string;
      type?: ExerciseTypeCode;
      favoritesOnly?: boolean;
    }): Promise<SerializedExercise[]> {
      const search = filters?.search?.trim();
      const rows = await prisma.exercise.findMany({
        where: {
          userId,
          ...(filters?.type ? { type: filters.type } : {}),
          ...(filters?.favoritesOnly ? { isFavorite: true } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search } },
                  { muscleGroup: { contains: search } },
                ],
              }
            : {}),
        },
        orderBy: [{ isFavorite: 'desc' }, { name: 'asc' }],
      });
      return rows.map(serializeExercise);
    },

    async getExercise(id: string): Promise<SerializedExercise | null> {
      const row = await prisma.exercise.findFirst({
        where: { id, userId },
      });
      return row ? serializeExercise(row) : null;
    },

    async createExercise(
      payload: CreateExercisePayload
    ): Promise<SerializedExercise> {
      const duplicate = await prisma.exercise.findFirst({
        where: { userId, name: payload.name },
        select: { id: true },
      });
      if (duplicate) {
        throw new ExerciseAlreadyExistsError(payload.name);
      }

      const created = await prisma.exercise.create({
        data: {
          userId,
          name: payload.name,
          type: payload.type,
          muscleGroup: payload.muscleGroup ?? null,
          defaultUnit: payload.defaultUnit ?? null,
          notes: payload.notes ?? null,
          isFavorite: payload.isFavorite ?? false,
        },
      });
      return serializeExercise(created);
    },

    async updateExercise(
      id: string,
      payload: UpdateExercisePayload
    ): Promise<SerializedExercise | null> {
      const existing = await prisma.exercise.findFirst({
        where: { id, userId },
      });
      if (!existing) return null;

      if (payload.name && payload.name !== existing.name) {
        const dup = await prisma.exercise.findFirst({
          where: { userId, name: payload.name, NOT: { id } },
          select: { id: true },
        });
        if (dup) {
          throw new ExerciseAlreadyExistsError(payload.name);
        }
      }

      const updated = await prisma.exercise.update({
        where: { id: existing.id },
        data: {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.type !== undefined ? { type: payload.type } : {}),
          ...(payload.muscleGroup !== undefined
            ? { muscleGroup: payload.muscleGroup }
            : {}),
          ...(payload.defaultUnit !== undefined
            ? { defaultUnit: payload.defaultUnit }
            : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
          ...(payload.isFavorite !== undefined
            ? { isFavorite: payload.isFavorite }
            : {}),
        },
      });
      return serializeExercise(updated);
    },

    async deleteExercise(id: string): Promise<boolean> {
      const result = await prisma.exercise.deleteMany({
        where: { id, userId },
      });
      return result.count > 0;
    },

    // =========================================================================
    // WORKOUTS CRUD & OVERVIEW
    // =========================================================================
    async getOverview(
      filters?: { category?: ExerciseTypeCode; limit?: number },
      now: Date = new Date()
    ): Promise<WorkoutsOverview> {
      const goals = await goalsService.getGoals();
      const todayDayDate = getDayDateForInstant(now, goals.timezone);
      const sevenDaysAgo = shiftDayDate(todayDayDate, -6);
      const thirtyDaysAgo = shiftDayDate(todayDayDate, -29);

      const rawWorkouts = await prisma.workout.findMany({
        where: {
          userId,
          ...(filters?.category ? { category: filters.category } : {}),
        },
        include: {
          entries: { orderBy: { orderIndex: 'asc' } },
        },
        orderBy: [{ dayDate: 'desc' }, { startedAt: 'desc' }],
        ...(filters?.limit ? { take: filters.limit } : {}),
      });

      const workouts = rawWorkouts.map(serializeWorkout);

      // Statistiques sur tous les entraînements récents de l'utilisateur (hors filtre catégorie)
      const recent30 = await prisma.workout.findMany({
        where: {
          userId,
          dayDate: { gte: thirtyDaysAgo, lte: todayDayDate },
        },
        include: { entries: true },
      });

      const weeklyCompleted = recent30.filter(
        (w) => w.dayDate >= sevenDaysAgo
      ).length;
      const monthlyCompleted = recent30.length;
      const monthlyDurationMin = recent30.reduce(
        (sum, w) => sum + (w.durationMin ?? 0),
        0
      );
      const monthlyVolumeKg =
        Math.round(
          recent30.reduce((sum, w) => {
            const summary = summarizeWorkoutEntries(
              w.entries.map((e) => ({
                exerciseType: e.exerciseType as ExerciseTypeCode,
                sets: e.sets,
                reps: e.reps,
                loadKg: e.loadKg,
              }))
            );
            return sum + (summary.totalVolumeKg ?? 0);
          }, 0) * 10
        ) / 10;

      return {
        todayDayDate,
        timezone: goals.timezone,
        weeklyTarget: goals.weeklyWorkoutTarget,
        weeklyCompleted,
        monthlyCompleted,
        monthlyDurationMin,
        monthlyVolumeKg,
        workouts,
      };
    },

    async getWorkout(id: string): Promise<SerializedWorkout | null> {
      const raw = await prisma.workout.findFirst({
        where: { id, userId },
        include: { entries: { orderBy: { orderIndex: 'asc' } } },
      });
      return raw ? serializeWorkout(raw) : null;
    },

    async createWorkout(
      payload: CreateWorkoutPayload,
      now: Date = new Date()
    ): Promise<SerializedWorkout> {
      const goals = await goalsService.getGoals();
      const dayDate =
        payload.dayDate ?? getDayDateForInstant(now, goals.timezone);

      // Vérifie que tous les exerciseId référencés appartiennent bien à l'utilisateur
      const referencedIds = Array.from(
        new Set(
          payload.entries
            .map((e) => e.exerciseId)
            .filter((id): id is string => Boolean(id))
        )
      );

      const ownedExercises = referencedIds.length
        ? await prisma.exercise.findMany({
            where: { userId, id: { in: referencedIds } },
            select: { id: true, name: true },
          })
        : [];

      const ownedMap = new Map(ownedExercises.map((e) => [e.id, e.name]));
      for (const refId of referencedIds) {
        if (!ownedMap.has(refId)) {
          throw new ExerciseNotFoundError();
        }
      }

      const created = await prisma.workout.create({
        data: {
          userId,
          title: payload.title,
          category: payload.category,
          dayDate,
          startedAt: now,
          durationMin: payload.durationMin ?? null,
          notes: payload.notes ?? null,
          entries: {
            create: payload.entries.map((entry, idx) => ({
              userId,
              exerciseId: entry.exerciseId ?? null,
              exerciseNameSnapshot:
                (entry.exerciseId ? ownedMap.get(entry.exerciseId) : null) ??
                entry.exerciseName,
              exerciseType: entry.exerciseType,
              orderIndex: idx,
              sets: entry.sets ?? null,
              reps: entry.reps ?? null,
              loadKg: entry.loadKg ?? null,
              durationSec: entry.durationSec ?? null,
              distanceKm: entry.distanceKm ?? null,
              notes: entry.notes ?? null,
            })),
          },
        },
        include: { entries: { orderBy: { orderIndex: 'asc' } } },
      });

      return serializeWorkout(created);
    },

    async updateWorkout(
      id: string,
      payload: UpdateWorkoutPayload
    ): Promise<SerializedWorkout | null> {
      const existing = await prisma.workout.findFirst({
        where: { id, userId },
        select: { id: true },
      });
      if (!existing) return null;

      if (payload.entries) {
        const referencedIds = Array.from(
          new Set(
            payload.entries
              .map((e) => e.exerciseId)
              .filter((eid): eid is string => Boolean(eid))
          )
        );
        const ownedExercises = referencedIds.length
          ? await prisma.exercise.findMany({
              where: { userId, id: { in: referencedIds } },
              select: { id: true, name: true },
            })
          : [];
        const ownedMap = new Map(ownedExercises.map((e) => [e.id, e.name]));
        for (const refId of referencedIds) {
          if (!ownedMap.has(refId)) {
            throw new ExerciseNotFoundError();
          }
        }

        const updated = await prisma.$transaction(async (tx) => {
          await tx.workoutEntry.deleteMany({
            where: { workoutId: existing.id, userId },
          });

          return tx.workout.update({
            where: { id: existing.id },
            data: {
              ...(payload.title !== undefined ? { title: payload.title } : {}),
              ...(payload.category !== undefined
                ? { category: payload.category }
                : {}),
              ...(payload.dayDate !== undefined
                ? { dayDate: payload.dayDate }
                : {}),
              ...(payload.durationMin !== undefined
                ? { durationMin: payload.durationMin }
                : {}),
              ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
              entries: {
                create: payload.entries!.map((entry, idx) => ({
                  userId,
                  exerciseId: entry.exerciseId ?? null,
                  exerciseNameSnapshot:
                    (entry.exerciseId ? ownedMap.get(entry.exerciseId) : null) ??
                    entry.exerciseName,
                  exerciseType: entry.exerciseType,
                  orderIndex: idx,
                  sets: entry.sets ?? null,
                  reps: entry.reps ?? null,
                  loadKg: entry.loadKg ?? null,
                  durationSec: entry.durationSec ?? null,
                  distanceKm: entry.distanceKm ?? null,
                  notes: entry.notes ?? null,
                })),
              },
            },
            include: { entries: { orderBy: { orderIndex: 'asc' } } },
          });
        });

        return serializeWorkout(updated);
      }

      const updated = await prisma.workout.update({
        where: { id: existing.id },
        data: {
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.category !== undefined
            ? { category: payload.category }
            : {}),
          ...(payload.dayDate !== undefined ? { dayDate: payload.dayDate } : {}),
          ...(payload.durationMin !== undefined
            ? { durationMin: payload.durationMin }
            : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        },
        include: { entries: { orderBy: { orderIndex: 'asc' } } },
      });

      return serializeWorkout(updated);
    },

    async deleteWorkout(id: string): Promise<boolean> {
      const result = await prisma.workout.deleteMany({
        where: { id, userId },
      });
      return result.count > 0;
    },
  };
}
