import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createCombatService } from '@/lib/services/combat-service';
import { updateCombatSessionSchema } from '@/lib/validation/combat';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();
    const { id } = await context.params;
    const session = await createCombatService(getPrisma(), userId).getSession(id);

    if (!session) {
      return NextResponse.json(
        { error: 'Séance de combat introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ session });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/combat/sessions/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de consulter cette séance.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateCombatSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Modifications invalides.',
        },
        { status: 400 }
      );
    }

    const session = await createCombatService(
      getPrisma(),
      userId
    ).updateSession(id, parsed.data);

    if (!session) {
      return NextResponse.json(
        { error: 'Séance de combat introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ session });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/combat/sessions/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de mettre à jour cette séance.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();
    const { id } = await context.params;
    const deleted = await createCombatService(
      getPrisma(),
      userId
    ).deleteSession(id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Séance de combat introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/combat/sessions/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette séance.' },
      { status: 500 }
    );
  }
}
