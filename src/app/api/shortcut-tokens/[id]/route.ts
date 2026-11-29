import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createShortcutService } from '@/lib/services/shortcut-service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const userId = await requireApiUserId();
    const { id } = await context.params;
    const revoked = await createShortcutService(
      getPrisma(),
      userId
    ).revokeToken(id);

    if (!revoked) {
      return NextResponse.json(
        { error: 'Token Apple Shortcuts introuvable.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ token: revoked });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('DELETE /api/shortcut-tokens/[id] error:', error);
    return NextResponse.json(
      { error: 'Impossible de révoquer ce token.' },
      { status: 500 }
    );
  }
}
