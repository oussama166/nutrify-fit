import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createFoodService } from '@/lib/services/food-service';
import {
  FoodsCatalogClient,
  type SerializedFood,
} from '@/components/features/foods/FoodsCatalogClient';
import type { FoodUnitCode } from '@/lib/domain/nutrition';

export const dynamic = 'force-dynamic';

export default async function FoodsPage() {
  const { id: userId } = await requirePageUser();
  const service = createFoodService(getPrisma(), userId);
  const foods = await service.listFoods();

  const serialized: SerializedFood[] = foods.map((f) => ({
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
    <FoodsCatalogClient
      initialFoods={serialized}
      sourceName={service.sourceName}
    />
  );
}
