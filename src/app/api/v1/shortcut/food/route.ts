import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  authenticateShortcutRequest,
  extractIdempotencyKey,
  shortcutErrorResponse,
} from '@/lib/auth/shortcut-token';
import {
  IncompatibleUnitError,
  InvalidQuantityError,
} from '@/lib/domain/nutrition';
import {
  createShortcutService,
  ShortcutServiceError,
} from '@/lib/services/shortcut-service';
import {
  idempotencyKeySchema,
  shortcutFoodSchema,
} from '@/lib/validation/shortcut';

export async function POST(request: Request) {
  try {
    const prisma = getPrisma();
    const auth = await authenticateShortcutRequest(request, prisma);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          error: 'Corps JSON invalide ou manquant.',
          code: 'INVALID_JSON',
        },
        { status: 400 }
      );
    }

    const parsed = shortcutFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Payload alimentaire invalide.',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const rawIdempotencyKey = extractIdempotencyKey(
      request,
      parsed.data.idempotencyKey
    );
    if (rawIdempotencyKey !== undefined) {
      const keyCheck = idempotencyKeySchema.safeParse(rawIdempotencyKey);
      if (!keyCheck.success) {
        return NextResponse.json(
          {
            error:
              keyCheck.error.issues[0]?.message ??
              'Clé d’idempotence invalide.',
            code: 'INVALID_IDEMPOTENCY_KEY',
          },
          { status: 400 }
        );
      }
    }

    const service = createShortcutService(prisma, auth.userId);
    const result = await service.logFood(parsed.data, rawIdempotencyKey);

    return NextResponse.json(result, {
      status: result.duplicate ? 200 : 201,
    });
  } catch (error) {
    const authRes = shortcutErrorResponse(error);
    if (authRes) return authRes;

    if (error instanceof ShortcutServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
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

    console.error('POST /api/v1/shortcut/food error:', error);
    return NextResponse.json(
      {
        error: 'Impossible d’enregistrer cette prise alimentaire.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}
