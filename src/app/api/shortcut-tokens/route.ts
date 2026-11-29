import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createShortcutService } from '@/lib/services/shortcut-service';
import { createShortcutTokenSchema } from '@/lib/validation/shortcut';

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const tokens = await createShortcutService(getPrisma(), userId).listTokens();
    return NextResponse.json({ tokens });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/shortcut-tokens error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger vos tokens Apple Shortcuts.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = createShortcutTokenSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Données de création du token invalides.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createShortcutService(
      getPrisma(),
      userId
    ).createToken(parsed.data);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('POST /api/shortcut-tokens error:', error);
    return NextResponse.json(
      { error: 'Impossible de générer le token Apple Shortcuts.' },
      { status: 500 }
    );
  }
}
