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
import { createCombatDisciplineSchema } from '@/lib/validation/combat';

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const disciplines = await createCombatService(
      getPrisma(),
      userId
    ).listDisciplines();
    return NextResponse.json({ disciplines });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/combat/disciplines error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger les disciplines.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createCombatDisciplineSchema.safeParse(body);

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
    ).createDiscipline(parsed.data);

    return NextResponse.json({ discipline }, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    if (error instanceof CombatServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error('POST /api/combat/disciplines error:', error);
    return NextResponse.json(
      { error: 'Impossible de créer cette discipline.' },
      { status: 500 }
    );
  }
}
