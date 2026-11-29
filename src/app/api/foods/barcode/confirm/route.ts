import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { InvalidBarcodeError } from '@/lib/domain/barcode';
import {
  IncompatibleUnitError,
  InvalidQuantityError,
} from '@/lib/domain/nutrition';
import { createBarcodeService } from '@/lib/services/barcode-service';
import { confirmScannedFoodSchema } from '@/lib/validation/barcode';

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = confirmScannedFoodSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Données de confirmation du produit scanné invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createBarcodeService(
      getPrisma(),
      userId
    ).confirmScannedFood(parsed.data);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (
      error instanceof InvalidBarcodeError ||
      error instanceof IncompatibleUnitError ||
      error instanceof InvalidQuantityError
    ) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 }
      );
    }

    console.error('POST /api/foods/barcode/confirm error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer ce produit scanné.' },
      { status: 500 }
    );
  }
}
