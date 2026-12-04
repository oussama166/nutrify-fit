import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import {
  CombatServiceError,
  createCombatService,
} from '@/lib/services/combat-service';
import { updateCombatDisciplineSchema } from '@/lib/validation/combat';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateCombatDisciplineSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Nom de discipline invalide.',
        },
        { status: 400 }
      );
    }

    const discipline = await createCombatService(
      getPrisma(),
      userId
    ).updateDiscipline(id, parsed.data.name);

    if (!discipline) {
      return NextResponse.json(
        { error: 'Discipline introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ discipline });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof CombatServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('PATCH /api/combat/disciplines/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de modifier cette discipline.' },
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
    ).deleteDiscipline(id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Discipline introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof CombatServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('DELETE /api/combat/disciplines/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de supprimer cette discipline.' },
      { status: 500 }
    );
  }
}
