import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  getTodayDayDate,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  FoodNotFoundError,
  MealNotFoundError,
  createFoodService,
} from '@/lib/services/food-service';
import {
  IncompatibleUnitError,
  InvalidQuantityError,
} from '@/lib/domain/nutrition';
import { createFoodEntrySchema } from '@/lib/validation/food';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createFoodEntrySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Données d’entrée alimentaire invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const prisma = getPrisma();
    const userId = await getActiveUserId();
    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const defaultDayDate = getTodayDayDate(profile?.timezone ?? 'Europe/Paris');

    const service = createFoodService(prisma, userId);
    const result = await service.logFoodToMeal(parsed.data, defaultDayDate);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof FoodNotFoundError || error instanceof MealNotFoundError) {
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
    console.error('POST /api/food-entries error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer cette entrée alimentaire.' },
      { status: 500 }
    );
  }
}
