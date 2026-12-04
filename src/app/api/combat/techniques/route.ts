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
import { createCombatTechniqueSchema } from '@/lib/validation/combat';

export async function GET(request: Request) {
  try {
    const userId = await requireApiUserId();
    const { searchParams } = new URL(request.url);
    const disciplineId = searchParams.get('disciplineId') ?? undefined;
    const techniques = await createCombatService(
      getPrisma(),
      userId
    ).listTechniques(disciplineId);
    return NextResponse.json({ techniques });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/combat/techniques error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les techniques.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createCombatTechniqueSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Données technique invalides.',
        },
        { status: 400 }
      );
    }

    const technique = await createCombatService(
      getPrisma(),
      userId
    ).createTechnique(parsed.data);

    return NextResponse.json({ technique }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof CombatServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/combat/techniques error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer cette technique.' },
      { status: 500 }
    );
  }
}
