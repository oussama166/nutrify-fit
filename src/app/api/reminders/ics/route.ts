import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createReminderService } from '@/lib/services/reminder-service';

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const { ics } = await createReminderService(
      getPrisma(),
      userId
    ).generateIcs();

    return new NextResponse(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="nutrifit-rappels.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/reminders/ics error:', error);
    return NextResponse.json(
      { error: 'Impossible de générer le fichier calendrier.' },
      { status: 500 }
    );
  }
}
