import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createMealService } from '@/lib/services/meal-service';
import { createFoodService } from '@/lib/services/food-service';
import { MealsJournalClient } from '@/components/features/meals/MealsJournalClient';
import type { SerializedFood } from '@/components/features/foods/FoodsCatalogClient';
import type { FoodUnitCode } from '@/lib/domain/nutrition';

export const dynamic = 'force-dynamic';

interface MealsPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function MealsPage({ searchParams }: MealsPageProps) {
  const { date } = await searchParams;
  const prisma = getPrisma();
  const { id: userId } = await requirePageUser();

  const [journal, foods] = await Promise.all([
    createMealService(prisma, userId).getDailyJournal(date),
    createFoodService(prisma, userId).listFoods(),
  ]);

  const serializedFoods: SerializedFood[] = foods.map((f) => ({
    id: f.id,
    name: f.name,
    brand: f.brand,
    category: f.category,
    referenceQuantity: f.referenceQuantity,
    referenceUnit: f.referenceUnit as FoodUnitCode,
    servingSize: f.servingSize,
    servingUnit: (f.servingUnit as FoodUnitCode | null) ?? null,
    calories: f.calories,
    proteinG: f.proteinG,
    carbsG: f.carbsG,
    fatG: f.fatG,
    fiberG: f.fiberG,
    isFavorite: f.isFavorite,
    source: f.source,
  }));

  return (
    <MealsJournalClient
      key={journal.dayDate}
      initialJournal={journal}
      catalogFoods={serializedFoods}
    />
  );
}
