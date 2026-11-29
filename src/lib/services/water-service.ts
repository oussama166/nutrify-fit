import type { PrismaClient } from '@/generated/prisma/client';
import {
  buildWaterDailySeries,
  toCanonicalWaterMl,
  type WaterPeriodSummary,
  type WaterUnitCode,
} from '@/lib/domain/biometrics';
import {
  getDayDateForInstant,
  isValidDayDate,
  shiftDayDate,
} from '@/lib/domain/date';
import { createGoalsService } from './goals-service';
import type {
  CreateWaterEntryPayload,
  UpdateWaterEntryPayload,
} from '@/lib/validation/biometrics';

export interface SerializedWaterEntry {
  id: string;
  amountMl: number;
  dayDate: string;
  loggedAt: string;
  timeLabel: string;
  label: string | null;
}

export interface WaterOverview {
  dayDate: string;
  todayDayDate: string;
  timezone: string;
  preferredUnit: WaterUnitCode;
  dailyTargetMl: number;
  todayTotalMl: number;
  todayEntries: SerializedWaterEntry[];
  periodSummary: WaterPeriodSummary;
}

function formatTime(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

export function createWaterService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    async getOverview(
      requestedDayDate?: string,
      periodDays = 7,
      now: Date = new Date()
    ): Promise<WaterOverview> {
      const [goals, profile] = await Promise.all([
        goalsService.getGoals(),
        prisma.profile.findUnique({
          where: { userId },
          select: { waterUnit: true },
        }),
      ]);

      const todayDayDate = getDayDateForInstant(now, goals.timezone);
      const dayDate =
        requestedDayDate && isValidDayDate(requestedDayDate)
          ? requestedDayDate
          : todayDayDate;
      const safePeriodDays = Math.min(90, Math.max(7, periodDays));
      const startDayDate = shiftDayDate(dayDate, -(safePeriodDays - 1));

      const [dayRows, periodRows] = await Promise.all([
        prisma.waterEntry.findMany({
          where: { userId, dayDate },
          orderBy: { loggedAt: 'desc' },
        }),
        prisma.waterEntry.findMany({
          where: {
            userId,
            dayDate: { gte: startDayDate, lte: dayDate },
          },
          select: { dayDate: true, amountMl: true },
        }),
      ]);

      const todayEntries: SerializedWaterEntry[] = dayRows.map((row) => ({
        id: row.id,
        amountMl: row.amountMl,
        dayDate: row.dayDate,
        loggedAt: row.loggedAt.toISOString(),
        timeLabel: formatTime(row.loggedAt, goals.timezone),
        label: row.label,
      }));

      const todayTotalMl = todayEntries.reduce((s, e) => s + e.amountMl, 0);
      const periodSummary = buildWaterDailySeries(
        periodRows,
        dayDate,
        safePeriodDays,
        goals.dailyWaterTargetMl
      );

      return {
        dayDate,
        todayDayDate,
        timezone: goals.timezone,
        preferredUnit: (profile?.waterUnit as WaterUnitCode) ?? 'ML',
        dailyTargetMl: goals.dailyWaterTargetMl,
        todayTotalMl,
        todayEntries,
        periodSummary,
      };
    },

    async createEntry(
      payload: CreateWaterEntryPayload,
      now: Date = new Date()
    ): Promise<SerializedWaterEntry> {
      const goals = await goalsService.getGoals();
      const dayDate =
        payload.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const amountMl = toCanonicalWaterMl(payload.amount, payload.unit);

      const created = await prisma.waterEntry.create({
        data: {
          userId,
          amountMl,
          dayDate,
          loggedAt: now,
          label: payload.label ?? null,
        },
      });

      return {
        id: created.id,
        amountMl: created.amountMl,
        dayDate: created.dayDate,
        loggedAt: created.loggedAt.toISOString(),
        timeLabel: formatTime(created.loggedAt, goals.timezone),
        label: created.label,
      };
    },

    async updateEntry(
      id: string,
      payload: UpdateWaterEntryPayload
    ): Promise<SerializedWaterEntry | null> {
      const existing = await prisma.waterEntry.findFirst({
        where: { id, userId },
      });
      if (!existing) return null;

      const goals = await goalsService.getGoals();
      const amountMl =
        payload.amount !== undefined
          ? toCanonicalWaterMl(payload.amount, payload.unit)
          : existing.amountMl;

      const updated = await prisma.waterEntry.update({
        where: { id: existing.id },
        data: {
          amountMl,
          ...(payload.dayDate !== undefined ? { dayDate: payload.dayDate } : {}),
          ...(payload.label !== undefined ? { label: payload.label } : {}),
        },
      });

      return {
        id: updated.id,
        amountMl: updated.amountMl,
        dayDate: updated.dayDate,
        loggedAt: updated.loggedAt.toISOString(),
        timeLabel: formatTime(updated.loggedAt, goals.timezone),
        label: updated.label,
      };
    },

    async deleteEntry(id: string): Promise<boolean> {
      const result = await prisma.waterEntry.deleteMany({
        where: { id, userId },
      });
      return result.count > 0;
    },
  };
}
