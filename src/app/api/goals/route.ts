import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createGoalsService } from '@/lib/services/goals-service';
import { updateGoalsSchema } from '@/lib/validation/goals';

export async function GET() {
  try {
    const userId = await getActiveUserId();
    const service = createGoalsService(getPrisma(), userId);
    const goals = await service.getGoals();

    return NextResponse.json({ goals });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/goals error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les objectifs.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = updateGoalsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Objectifs invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createGoalsService(getPrisma(), userId);
    const goals = await service.updateGoals(parsed.data);

    return NextResponse.json({ goals });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PUT /api/goals error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer les objectifs.' },
      { status: 500 }
    );
  }
}
