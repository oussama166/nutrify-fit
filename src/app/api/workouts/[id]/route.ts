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
import { updateWorkoutSchema } from '@/lib/validation/workout';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const workout = await service.getWorkout(id);

    if (!workout) {
      return NextResponse.json({ error: 'Séance introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ workout });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/workouts/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de consulter cette séance.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateWorkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Modifications de séance invalides.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const workout = await service.updateWorkout(id, parsed.data);

    if (!workout) {
      return NextResponse.json({ error: 'Séance introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ workout });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof ExerciseNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('PATCH /api/workouts/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de mettre à jour cette séance.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createWorkoutService(getPrisma(), userId);
    const deleted = await service.deleteWorkout(id);

    if (!deleted) {
      return NextResponse.json({ error: 'Séance introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/workouts/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette séance.' },
      { status: 500 }
    );
  }
}
