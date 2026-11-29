import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createWaterService } from '@/lib/services/water-service';
import { updateWaterEntrySchema } from '@/lib/validation/biometrics';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateWaterEntrySchema.safeParse(body);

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
    const entry = await createWaterService(getPrisma(), userId).updateEntry(
      id,
      parsed.data
    );

    if (!entry) {
      return NextResponse.json(
        { error: 'Prise d’eau introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ entry });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/water/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier cette prise d’eau.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const deleted = await createWaterService(getPrisma(), userId).deleteEntry(
      id
    );

    if (!deleted) {
      return NextResponse.json(
        { error: 'Prise d’eau introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/water/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette prise d’eau.' },
      { status: 500 }
    );
  }
}
