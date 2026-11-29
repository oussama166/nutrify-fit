import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  getActiveUserId,
  isUnauthorizedError,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createWeightService } from '@/lib/services/weight-service';
import { updateWeightEntrySchema } from '@/lib/validation/biometrics';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateWeightEntrySchema.safeParse(body);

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
    const entry = await createWeightService(getPrisma(), userId).updateEntry(
      id,
      parsed.data
    );

    if (!entry) {
      return NextResponse.json(
        { error: 'Pesée introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ entry });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/weight/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier cette pesée.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getActiveUserId();
    const deleted = await createWeightService(getPrisma(), userId).deleteEntry(
      id
    );

    if (!deleted) {
      return NextResponse.json(
        { error: 'Pesée introuvable.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/weight/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette pesée.' },
      { status: 500 }
    );
  }
}
