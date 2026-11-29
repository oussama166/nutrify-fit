// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import {
  ExerciseAlreadyExistsError,
  ExerciseNotFoundError,
  createWorkoutService,
} from './workout-service';

describe('Sprint 5 — WorkoutService CRUD, historique, snapshot exercice et isolation', () => {
  let tmpDir: string;
  let prisma: PrismaClient;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint5-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });

    const userA = await prisma.user.create({
      data: { email: 'wo-a@nutrifit.test', name: 'Athlète A' },
    });
    const userB = await prisma.user.create({
      data: { email: 'wo-b@nutrifit.test', name: 'Athlète B' },
    });
    userAId = userA.id;
    userBId = userB.id;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('gère le CRUD exercices, bloque les doublons et préserve le snapshot lors de la suppression', async () => {
    const svcA = createWorkoutService(prisma, userAId);

    const bench = await svcA.createExercise({
      name: 'Développé couché barre',
      type: 'STRENGTH',
      muscleGroup: 'Pectoraux',
      defaultUnit: 'kg',
      isFavorite: true,
    });
    const run = await svcA.createExercise({
      name: 'Course endurance',
      type: 'CARDIO',
      muscleGroup: 'Cardio',
      defaultUnit: 'km',
      isFavorite: false,
    });

    // Doublon refusé pour le même utilisateur
    await expect(
      svcA.createExercise({
        name: 'Développé couché barre',
        type: 'STRENGTH',
        isFavorite: false,
      })
    ).rejects.toThrow(ExerciseAlreadyExistsError);

    // Création d'une séance mixte Musculation + Cardio
    const workout = await svcA.createWorkout(
      {
        title: 'Hybride Force & Cardio',
        category: 'STRENGTH',
        dayDate: '2026-11-25',
        durationMin: 55,
        notes: 'Séance test',
        entries: [
          {
            exerciseId: bench.id,
            exerciseName: bench.name,
            exerciseType: 'STRENGTH',
            sets: 4,
            reps: 8,
            loadKg: 75, // 2 400 kg
          },
          {
            exerciseId: run.id,
            exerciseName: run.name,
            exerciseType: 'CARDIO',
            durationSec: 1500, // 25 min
            distanceKm: 5, // 5'00/km
          },
        ],
      },
      new Date('2026-11-25T10:00:00.000Z')
    );

    expect(workout.summary.exerciseCount).toBe(2);
    expect(workout.summary.totalSets).toBe(4);
    expect(workout.summary.totalVolumeKg).toBe(2400);
    expect(workout.summary.totalDistanceKm).toBe(5);
    expect(workout.summary.paceMinPerKm).toBe("5'00/km");

    // Suppression de l'exercice `bench` -> l'historique conserve exerciseNameSnapshot
    expect(await svcA.deleteExercise(bench.id)).toBe(true);
    const reloaded = await svcA.getWorkout(workout.id);
    expect(reloaded?.entries[0].exerciseId).toBeNull();
    expect(reloaded?.entries[0].exerciseNameSnapshot).toBe(
      'Développé couché barre'
    );

    // Mise à jour des notes de séance
    const patched = await svcA.updateWorkout(workout.id, {
      notes: 'Note mise à jour',
    });
    expect(patched?.notes).toBe('Note mise à jour');

    // Vue d'ensemble 30 jours
    const overview = await svcA.getOverview(
      undefined,
      new Date('2026-11-29T12:00:00.000Z')
    );
    expect(overview.weeklyCompleted).toBe(1);
    expect(overview.monthlyCompleted).toBe(1);
    expect(overview.monthlyDurationMin).toBe(55);
    expect(overview.monthlyVolumeKg).toBe(2400);

    // Isolation stricte User B
    const svcB = createWorkoutService(prisma, userBId);
    expect(await svcB.getWorkout(workout.id)).toBeNull();
    expect(await svcB.updateWorkout(workout.id, { title: 'Piraté' })).toBeNull();
    expect(await svcB.deleteWorkout(workout.id)).toBe(false);
    expect(await svcB.deleteExercise(run.id)).toBe(false);

    // User B ne peut pas référencer un exerciseId appartenant à User A
    await expect(
      svcB.createWorkout({
        title: 'Tentative cross-user',
        category: 'CARDIO',
        dayDate: '2026-11-25',
        entries: [
          {
            exerciseId: run.id,
            exerciseName: run.name,
            exerciseType: 'CARDIO',
            durationSec: 600,
          },
        ],
      })
    ).rejects.toThrow(ExerciseNotFoundError);

    // Suppression propre par User A
    expect(await svcA.deleteWorkout(workout.id)).toBe(true);
    expect(await svcA.getWorkout(workout.id)).toBeNull();
  });
});
