import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  ExerciseNotFoundError,
  createWorkoutService,
} from '@/lib/services/workout-service';
import {
  createWorkoutSchema,
  exerciseTypeEnum,
} from '@/lib/validation/workout';
import type { ExerciseTypeCode } from '@/lib/domain/workout';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCat = searchParams.get('category');

    let category: ExerciseTypeCode | undefined;
    if (rawCat && rawCat !== 'ALL') {
      const parsed = exerciseTypeEnum.safeParse(rawCat);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Catégorie de séance invalide.' },
          { status: 400 }
        );
      }
      category = parsed.data;
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const overview = await service.getOverview({ category });

    return NextResponse.json({ overview });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/workouts error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les séances.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createWorkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données de séance invalides.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const workout = await service.createWorkout(parsed.data);

    return NextResponse.json({ workout }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ExerciseNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('POST /api/workouts error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette séance.' },
      { status: 500 }
    );
  }
}
