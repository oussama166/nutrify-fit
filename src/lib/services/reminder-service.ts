import { ReminderKind, type PrismaClient } from '@/generated/prisma/client';
import {
  buildRemindersIcs,
  parseDaysOfWeek,
  REMINDER_DEFAULTS,
  REMINDER_KINDS,
  serializeDaysOfWeek,
  type ReminderItem,
  type ReminderKindCode,
} from '@/lib/domain/reminders';
import { getDayDateForInstant } from '@/lib/domain/date';
import { createGoalsService } from '@/lib/services/goals-service';

export interface UpdateReminderInput {
  kind: ReminderKindCode;
  enabled: boolean;
  timeOfDay: string;
  daysOfWeek: number[];
  label?: string;
}

export function createReminderService(prisma: PrismaClient, userId: string) {
  return {
    async listReminders(): Promise<ReminderItem[]> {
      const existing = await prisma.reminderPreference.findMany({
        where: { userId },
      });
      const byKind = new Map(existing.map((r) => [r.kind as ReminderKindCode, r]));

      return REMINDER_KINDS.map((kind) => {
        const saved = byKind.get(kind);
        const def = REMINDER_DEFAULTS[kind];
        if (!saved) {
          return {
            kind,
            enabled: false,
            timeOfDay: def.timeOfDay,
            daysOfWeek: def.daysOfWeek,
            label: def.label,
          };
        }
        return {
          kind,
          enabled: saved.enabled,
          timeOfDay: saved.timeOfDay,
          daysOfWeek: parseDaysOfWeek(saved.daysOfWeek),
          label: saved.label || def.label,
        };
      });
    },

    async saveReminders(items: UpdateReminderInput[]): Promise<ReminderItem[]> {
      for (const item of items) {
        const def = REMINDER_DEFAULTS[item.kind];
        const daysStr = serializeDaysOfWeek(item.daysOfWeek);
        await prisma.reminderPreference.upsert({
          where: {
            userId_kind: { userId, kind: item.kind as ReminderKind },
          },
          create: {
            userId,
            kind: item.kind as ReminderKind,
            enabled: item.enabled,
            timeOfDay: item.timeOfDay,
            daysOfWeek: daysStr || '1,2,3,4,5,6,7',
            label: item.label?.trim() || def.label,
          },
          update: {
            enabled: item.enabled,
            timeOfDay: item.timeOfDay,
            daysOfWeek: daysStr || '1,2,3,4,5,6,7',
            label: item.label?.trim() || def.label,
          },
        });
      }

      return this.listReminders();
    },

    async generateIcs(now: Date = new Date()): Promise<{
      ics: string;
      activeCount: number;
    }> {
      const [reminders, goals] = await Promise.all([
        this.listReminders(),
        createGoalsService(prisma, userId).getGoals(),
      ]);
      const anchorDayDate = getDayDateForInstant(now, goals.timezone);
      const activeCount = reminders.filter(
        (r) => r.enabled && r.daysOfWeek.length > 0
      ).length;

      return {
        ics: buildRemindersIcs({
          reminders,
          timezone: goals.timezone,
          anchorDayDate,
          now,
        }),
        activeCount,
      };
    },
  };
}
