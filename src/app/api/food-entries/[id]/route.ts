import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  FoodEntryNotFoundError,
  createMealService,
} from '@/lib/services/meal-service';
import {
  IncompatibleUnitError,
  InvalidQuantityError,
} from '@/lib/domain/nutrition';
import { updateFoodEntrySchema } from '@/lib/validation/meal';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateFoodEntrySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Modifications d’entrée invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createMealService(getPrisma(), userId);
    const entry = await service.updateFoodEntry(id, parsed.data);

    return NextResponse.json({ entry });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof FoodEntryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (
      error instanceof IncompatibleUnitError ||
      error instanceof InvalidQuantityError
    ) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 }
      );
    }
    console.error('PATCH /api/food-entries/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier cette entrée alimentaire.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createMealService(getPrisma(), userId);

    const deleted = await service.deleteFoodEntry(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Entrée alimentaire introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/food-entries/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette entrée alimentaire.' },
      { status: 500 }
    );
  }
}
