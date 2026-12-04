import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { createAppleHealthService } from '@/lib/services/apple-health-service';

const importSchema = z.object({
  content: z.string().min(10, 'Contenu d’export vide ou incomplet.'),
  dryRun: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const limit = checkRateLimit(`apple-health:${userId}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 15,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Trop d’imports rapprochés. Réessayez plus tard.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Payload d’import invalide.',
        },
        { status: 400 }
      );
    }

    const summary = await createAppleHealthService(
      getPrisma(),
      userId
    ).importPayload(parsed.data.content, { dryRun: parsed.data.dryRun });

    return NextResponse.json({ summary });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    const message =
      error instanceof Error
        ? error.message
        : 'Impossible d’analyser cet export Apple Santé.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
