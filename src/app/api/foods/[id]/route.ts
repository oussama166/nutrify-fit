import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createFoodService } from '@/lib/services/food-service';
import { updateFoodSchema } from '@/lib/validation/food';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createFoodService(getPrisma(), userId);

    const food = await service.getFood(id);
    if (!food) {
      return NextResponse.json({ error: 'Aliment introuvable.' }, { status: 404 });
    }

    return NextResponse.json({ food });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/foods/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de consulter cet aliment.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateFoodSchema.safeParse(body);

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
    const service = createFoodService(getPrisma(), userId);
    const food = await service.updateFood(id, parsed.data);

    if (!food) {
      return NextResponse.json({ error: 'Aliment introuvable.' }, { status: 404 });
    }

    return NextResponse.json({ food });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/foods/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de mettre à jour cet aliment.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const service = createFoodService(getPrisma(), userId);

    const deleted = await service.deleteFood(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Aliment introuvable.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/foods/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cet aliment.' },
      { status: 500 }
    );
  }
}
