import type { PrismaClient } from '@/generated/prisma/client';
import {
  computeWeightTrend,
  formatShortDateLabel,
  getPeriodStartDayDate,
  toCanonicalWeightKg,
  type StatsPeriod,
  type WeightTrendSummary,
  type WeightUnitCode,
} from '@/lib/domain/biometrics';
import { getDayDateForInstant } from '@/lib/domain/date';
import { createGoalsService } from './goals-service';
import type {
  CreateWeightEntryPayload,
  UpdateWeightEntryPayload,
} from '@/lib/validation/biometrics';

export interface SerializedWeightEntry {
  id: string;
  weightKg: number;
  inputUnit: WeightUnitCode;
  dayDate: string;
  shortLabel: string;
  measuredAt: string;
  notes: string | null;
}

export interface WeightOverview {
  todayDayDate: string;
  timezone: string;
  period: StatsPeriod;
  preferredUnit: WeightUnitCode;
  targetWeightKg: number | null;
  trend: WeightTrendSummary;
  chartPoints: Array<{
    dayDate: string;
    shortLabel: string;
    weightKg: number;
  }>;
  entries: SerializedWeightEntry[];
}

export function createWeightService(prisma: PrismaClient, userId: string) {
  const goalsService = createGoalsService(prisma, userId);

  return {
    async getOverview(
      period: StatsPeriod = '30d',
      now: Date = new Date()
    ): Promise<WeightOverview> {
      const [goals, profile] = await Promise.all([
        goalsService.getGoals(),
        prisma.profile.findUnique({
          where: { userId },
          select: { weightUnit: true },
        }),
      ]);

      const todayDayDate = getDayDateForInstant(now, goals.timezone);
      const startDayDate =
        period === 'all' ? undefined : getPeriodStartDayDate(todayDayDate, period);

      const rowsDesc = await prisma.weightEntry.findMany({
        where: {
          userId,
          ...(startDayDate ? { dayDate: { gte: startDayDate } } : {}),
        },
        orderBy: [{ dayDate: 'desc' }, { measuredAt: 'desc' }],
      });

      const entries: SerializedWeightEntry[] = rowsDesc.map((row) => ({
        id: row.id,
        weightKg: row.weightKg,
        inputUnit: row.inputUnit as WeightUnitCode,
        dayDate: row.dayDate,
        shortLabel: formatShortDateLabel(row.dayDate),
        measuredAt: row.measuredAt.toISOString(),
        notes: row.notes,
      }));

      const entriesAsc = [...entries].reverse();
      const trend = computeWeightTrend(entriesAsc);

      return {
        todayDayDate,
        timezone: goals.timezone,
        period,
        preferredUnit: (profile?.weightUnit as WeightUnitCode) ?? 'KG',
        targetWeightKg: goals.targetWeightKg,
        trend,
        chartPoints: entriesAsc.map((e) => ({
          dayDate: e.dayDate,
          shortLabel: e.shortLabel,
          weightKg: e.weightKg,
        })),
        entries,
      };
    },

    async createEntry(
      payload: CreateWeightEntryPayload,
      now: Date = new Date()
    ): Promise<SerializedWeightEntry> {
      const goals = await goalsService.getGoals();
      const dayDate =
        payload.dayDate ?? getDayDateForInstant(now, goals.timezone);
      const weightKg = toCanonicalWeightKg(payload.weight, payload.unit);

      const created = await prisma.weightEntry.create({
        data: {
          userId,
          weightKg,
          inputUnit: payload.unit,
          dayDate,
          measuredAt: now,
          notes: payload.notes ?? null,
        },
      });

      return {
        id: created.id,
        weightKg: created.weightKg,
        inputUnit: created.inputUnit as WeightUnitCode,
        dayDate: created.dayDate,
        shortLabel: formatShortDateLabel(created.dayDate),
        measuredAt: created.measuredAt.toISOString(),
        notes: created.notes,
      };
    },

    async updateEntry(
      id: string,
      payload: UpdateWeightEntryPayload
    ): Promise<SerializedWeightEntry | null> {
      const existing = await prisma.weightEntry.findFirst({
        where: { id, userId },
      });
      if (!existing) return null;

      const weightKg =
        payload.weight !== undefined
          ? toCanonicalWeightKg(payload.weight, payload.unit)
          : existing.weightKg;

      const updated = await prisma.weightEntry.update({
        where: { id: existing.id },
        data: {
          weightKg,
          ...(payload.weight !== undefined ? { inputUnit: payload.unit } : {}),
          ...(payload.dayDate !== undefined ? { dayDate: payload.dayDate } : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        },
      });

      return {
        id: updated.id,
        weightKg: updated.weightKg,
        inputUnit: updated.inputUnit as WeightUnitCode,
        dayDate: updated.dayDate,
        shortLabel: formatShortDateLabel(updated.dayDate),
        measuredAt: updated.measuredAt.toISOString(),
        notes: updated.notes,
      };
    },

    async deleteEntry(id: string): Promise<boolean> {
      const result = await prisma.weightEntry.deleteMany({
        where: { id, userId },
      });
      return result.count > 0;
    },
  };
}
