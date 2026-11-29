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
import { updateExerciseSchema } from '@/lib/validation/workout';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const exercise = await service.getExercise(id);

    if (!exercise) {
      return NextResponse.json({ error: 'Exercice introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ exercise });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/exercises/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de consulter cet exercice.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateExerciseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Modifications invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const exercise = await service.updateExercise(id, parsed.data);

    if (!exercise) {
      return NextResponse.json({ error: 'Exercice introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ exercise });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ExerciseAlreadyExistsError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409 }
      );
    }
    console.error('PATCH /api/exercises/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de mettre à jour cet exercice.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const deleted = await service.deleteExercise(id);

    if (!deleted) {
      return NextResponse.json({ error: 'Exercice introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/exercises/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cet exercice.' },
      { status: 500 }
    );
  }
}
