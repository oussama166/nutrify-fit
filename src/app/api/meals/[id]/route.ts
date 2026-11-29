import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createMealService } from '@/lib/services/meal-service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createMealService(getPrisma(), userId);

    const deleted = await service.deleteMeal(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Repas introuvable.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/meals/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer ce repas.' },
      { status: 500 }
    );
  }
}
