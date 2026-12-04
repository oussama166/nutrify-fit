import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { isGeminiConfigured } from '@/lib/env';
import {
  createMealAssistantService,
  MealAssistantError,
} from '@/lib/services/meal-assistant-service';

const mealAssistSchema = z.object({
  description: z
    .string()
    .trim()
    .min(3, 'Décrivez brièvement votre repas (au moins 3 caractères).')
    .max(300, 'La description est limitée à 300 caractères.'),
});

export async function GET() {
  try {
    await requireApiUserId();
    return NextResponse.json({
      configured: isGeminiConfigured(),
      provider: 'google-gemini',
    });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    return NextResponse.json({ configured: false }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();

    const limit = checkRateLimit(`ai-meal:${userId}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 15,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error:
            'Limite d’utilisation de l’assistant atteinte pour le moment. Réessayez plus tard.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = mealAssistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Description de repas invalide.',
        },
        { status: 400 }
      );
    }

    const service = createMealAssistantService(getPrisma(), userId);
    const result = await service.suggestFromDescription(parsed.data.description);
    return NextResponse.json(result);
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof MealAssistantError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/ai/meal-assist error:', error);
    return NextResponse.json(
      {
        error:
          'L’assistant n’a pas pu analyser cette description. Vous pouvez ajouter vos aliments manuellement.',
      },
      { status: 502 }
    );
  }
}
