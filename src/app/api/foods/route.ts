import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createFoodService } from '@/lib/services/food-service';
import { createFoodSchema } from '@/lib/validation/food';

export async function GET(request: Request) {
  try {
    const userId = await getActiveUserId();
    const service = createFoodService(getPrisma(), userId);

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('q') ?? undefined;
    const category = searchParams.get('category') ?? undefined;
    const favoritesOnly = searchParams.get('favorites') === 'true';

    const foods = await service.listFoods({
      search,
      category,
      favoritesOnly,
    });

    return NextResponse.json({
      source: service.sourceName,
      foods,
    });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/foods error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger le catalogue alimentaire.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createFoodSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données aliment invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const userId = await getActiveUserId();
    const service = createFoodService(getPrisma(), userId);
    const food = await service.createFood(parsed.data);

    return NextResponse.json({ food }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('POST /api/foods error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer cet aliment.' },
      { status: 500 }
    );
  }
}
