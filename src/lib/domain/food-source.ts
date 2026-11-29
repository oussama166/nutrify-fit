import type { Food, PrismaClient } from '@/generated/prisma/client';

/**
 * Interface extensible de source de données alimentaires.
 * Sprint 3 : implémentation locale Prisma uniquement (aucune API externe branchée).
 * Des connecteurs externes (ex. CIQUAL, Open Food Facts) pourront implémenter
 * cette interface ultérieurement après validation explicite.
 */
export interface FoodSearchQuery {
  search?: string;
  category?: string;
  favoritesOnly?: boolean;
  limit?: number;
}

export interface FoodDataSource {
  readonly sourceName: string;
  searchFoods(userId: string, query?: FoodSearchQuery): Promise<Food[]>;
  getFoodById(userId: string, foodId: string): Promise<Food | null>;
}

export class LocalPrismaFoodSource implements FoodDataSource {
  readonly sourceName = 'LOCAL_PRISMA';

  constructor(private readonly prisma: PrismaClient) {}

  async searchFoods(userId: string, query: FoodSearchQuery = {}): Promise<Food[]> {
    const search = query.search?.trim();
    const category = query.category?.trim();

    return this.prisma.food.findMany({
      where: {
        userId,
        ...(query.favoritesOnly ? { isFavorite: true } : {}),
        ...(category && category !== 'ALL' ? { category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { brand: { contains: search } },
                { category: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ isFavorite: 'desc' }, { updatedAt: 'desc' }, { name: 'asc' }],
      ...(query.limit ? { take: query.limit } : {}),
    });
  }

  async getFoodById(userId: string, foodId: string): Promise<Food | null> {
    return this.prisma.food.findFirst({
      where: { id: foodId, userId },
    });
  }
}
