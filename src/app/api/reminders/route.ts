import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { createReminderService } from '@/lib/services/reminder-service';

const updateRemindersSchema = z.object({
  reminders: z
    .array(
      z.object({
        kind: z.enum(['WATER', 'MEAL', 'WEIGHT', 'WORKOUT']),
        enabled: z.boolean(),
        timeOfDay: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format horaire attendu : HH:MM.'),
        daysOfWeek: z
          .array(z.number().int().min(1).max(7))
          .min(1, 'Sélectionnez au moins un jour.')
          .max(7),
        label: z.string().trim().min(2).max(80).optional(),
      })
    )
    .min(1)
    .max(4),
});

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const reminders = await createReminderService(
      getPrisma(),
      userId
    ).listReminders();
    return NextResponse.json({ reminders });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/reminders error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger vos rappels.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = updateRemindersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? 'Configuration des rappels invalide.',
        },
        { status: 400 }
      );
    }

    const reminders = await createReminderService(
      getPrisma(),
      userId
    ).saveReminders(parsed.data.reminders);
    return NextResponse.json({ reminders });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('PATCH /api/reminders error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer vos rappels.' },
      { status: 500 }
    );
  }
}
