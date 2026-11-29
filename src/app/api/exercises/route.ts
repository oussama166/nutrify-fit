import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  ExerciseAlreadyExistsError,
  createWorkoutService,
} from '@/lib/services/workout-service';
import {
  createExerciseSchema,
  exerciseTypeEnum,
} from '@/lib/validation/workout';
import type { ExerciseTypeCode } from '@/lib/domain/workout';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('q') ?? undefined;
    const rawType = searchParams.get('type');
    const favoritesOnly = searchParams.get('favorites') === 'true';

    let type: ExerciseTypeCode | undefined;
    if (rawType && rawType !== 'ALL') {
      const parsedType = exerciseTypeEnum.safeParse(rawType);
      if (!parsedType.success) {
        return NextResponse.json(
          { error: 'Type d’exercice invalide.' },
          { status: 400 }
        );
      }
      type = parsedType.data;
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const exercises = await service.listExercises({
      search,
      type,
      favoritesOnly,
    });

    return NextResponse.json({ exercises });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/exercises error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger la bibliothèque d’exercices.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createExerciseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données d’exercice invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const exercise = await service.createExercise(parsed.data);

    return NextResponse.json({ exercise }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ExerciseAlreadyExistsError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409 }
      );
    }
    console.error('POST /api/exercises error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer cet exercice.' },
      { status: 500 }
    );
  }
}
