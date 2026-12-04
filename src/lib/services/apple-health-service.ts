import type { PrismaClient } from '@/generated/prisma/client';
import {
  APPLE_HEALTH_MAX_PAYLOAD_BYTES,
  parseAppleHealthPayload,
} from '@/lib/domain/apple-health';
import { createGoalsService } from '@/lib/services/goals-service';

export interface AppleHealthImportSummary {
  dryRun: boolean;
  detectedWeights: number;
  detectedWaters: number;
  importedWeights: number;
  importedWaters: number;
  skippedDuplicates: number;
  ignoredRecords: number;
  truncated: boolean;
}

export function createAppleHealthService(prisma: PrismaClient, userId: string) {
  return {
    async importPayload(
      rawContent: string,
      options: { dryRun: boolean }
    ): Promise<AppleHealthImportSummary> {
      if (Buffer.byteLength(rawContent, 'utf8') > APPLE_HEALTH_MAX_PAYLOAD_BYTES) {
        throw new Error(
          'Fichier trop volumineux (limite : 2 Mo par extrait importé).'
        );
      }

      const goals = await createGoalsService(prisma, userId).getGoals();
      const parsed = parseAppleHealthPayload(rawContent, goals.timezone);

      if (options.dryRun) {
        return {
          dryRun: true,
          detectedWeights: parsed.weights.length,
          detectedWaters: parsed.waters.length,
          importedWeights: 0,
          importedWaters: 0,
          skippedDuplicates: 0,
          ignoredRecords: parsed.ignoredCount,
          truncated: parsed.truncated,
        };
      }

      let importedWeights = 0;
      let importedWaters = 0;
      let skippedDuplicates = 0;

      for (const w of parsed.weights) {
        const existing = await prisma.weightEntry.findFirst({
          where: { userId, idempotencyKey: w.idempotencyKey },
          select: { id: true },
        });
        if (existing) {
          skippedDuplicates += 1;
          continue;
        }
        await prisma.weightEntry.create({
          data: {
            userId,
            weightKg: w.weightKg,
            inputUnit: 'KG',
            dayDate: w.dayDate,
            measuredAt: new Date(w.measuredAtIso),
            notes: 'Import Apple Santé',
            idempotencyKey: w.idempotencyKey,
          },
        });
        importedWeights += 1;
      }

      for (const h of parsed.waters) {
        const existing = await prisma.waterEntry.findFirst({
          where: { userId, idempotencyKey: h.idempotencyKey },
          select: { id: true },
        });
        if (existing) {
          skippedDuplicates += 1;
          continue;
        }
        await prisma.waterEntry.create({
          data: {
            userId,
            amountMl: h.amountMl,
            dayDate: h.dayDate,
            loggedAt: new Date(h.loggedAtIso),
            label: 'Import Apple Santé',
            idempotencyKey: h.idempotencyKey,
          },
        });
        importedWaters += 1;
      }

      return {
        dryRun: false,
        detectedWeights: parsed.weights.length,
        detectedWaters: parsed.waters.length,
        importedWeights,
        importedWaters,
        skippedDuplicates,
        ignoredRecords: parsed.ignoredCount,
        truncated: parsed.truncated,
      };
    },
  };
}
