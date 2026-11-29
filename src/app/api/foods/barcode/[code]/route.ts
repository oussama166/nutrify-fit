import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { checkRateLimit, getClientIpFromRequest } from '@/lib/auth/rate-limit';
import { InvalidBarcodeError } from '@/lib/domain/barcode';
import { createBarcodeService } from '@/lib/services/barcode-service';

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();

    const ip = getClientIpFromRequest(request);
    const rate = checkRateLimit(`barcode-lookup:${userId}:${ip}`, {
      windowMs: 60 * 1000,
      maxAttempts: 45,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Trop de scans en peu de temps. Réessayez dans ${rate.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSec) },
        }
      );
    }

    const { code } = await context.params;
    const decoded = decodeURIComponent(code);
    const service = createBarcodeService(getPrisma(), userId);
    const result = await service.lookupBarcode(decoded);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof InvalidBarcodeError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 }
      );
    }

    console.error('GET /api/foods/barcode/[code] error:', error);
    return NextResponse.json(
      { error: 'Impossible de rechercher ce code-barres pour le moment.' },
      { status: 500 }
    );
  }
}
