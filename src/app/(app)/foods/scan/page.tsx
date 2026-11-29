import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { getDayDateForInstant } from '@/lib/domain/date';
import { createBarcodeService } from '@/lib/services/barcode-service';
import { createGoalsService } from '@/lib/services/goals-service';
import { BarcodeScannerClient } from '@/components/features/scanner/BarcodeScannerClient';
import type { MealCategory } from '@/generated/prisma/client';

export const dynamic = 'force-dynamic';

const VALID_MEALS = new Set<MealCategory>([
  'BREAKFAST',
  'LUNCH',
  'DINNER',
  'SNACK',
]);

export default async function FoodScannerPage({
  searchParams,
}: {
  searchParams: Promise<{ meal?: string; date?: string }>;
}) {
  const { id: userId } = await requirePageUser();
  const params = await searchParams;
  const prisma = getPrisma();

  const [recentScanned, goals] = await Promise.all([
    createBarcodeService(prisma, userId).listRecentScannedFoods(6),
    createGoalsService(prisma, userId).getGoals(),
  ]);

  const today = getDayDateForInstant(new Date(), goals.timezone);
  const defaultDayDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today;
  const initialMealCategory =
    params.meal && VALID_MEALS.has(params.meal as MealCategory)
      ? (params.meal as MealCategory)
      : 'LUNCH';

  return (
    <BarcodeScannerClient
      initialRecentScanned={recentScanned}
      defaultDayDate={defaultDayDate}
      initialMealCategory={initialMealCategory}
    />
  );
}
