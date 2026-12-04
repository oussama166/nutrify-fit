import { generateText, Output } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { z } from 'zod';
import type { FoodUnit, PrismaClient } from '@/generated/prisma/client';
import {
  calculateFoodNutrition,
  isVolumeUnit,
  type FoodNutritionReference,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import {
  findCiqualReferenceFood,
  normalizeFrenchFoodQuery,
  type CiqualReferenceFood,
} from '@/lib/domain/ciqual-reference';
import { isGeminiConfigured } from '@/lib/env';

const extractedMealSchema = z.object({
  items: z
    .array(
      z.object({
        query: z.string().min(1).max(120),
        matchedFoodId: z.string().nullable(),
        quantity: z.number().positive().max(5000),
        unit: z.enum(['G', 'ML', 'UNIT', 'PORTION', 'TBSP', 'TSP', 'CUP']),
      })
    )
    .max(12),
});

export type ExtractedMealItem = z.infer<typeof extractedMealSchema>['items'][number];

export interface MealAssistCatalogItem {
  id: string;
  name: string;
  referenceUnit: FoodUnitCode;
  referenceQuantity: number;
}

export type MealAssistExtractor = (input: {
  description: string;
  catalog: MealAssistCatalogItem[];
}) => Promise<ExtractedMealItem[]>;

export interface MealAssistSuggestion {
  query: string;
  quantity: number;
  unit: FoodUnitCode;
  source: 'CATALOG' | 'CIQUAL' | 'UNKNOWN';
  matchedFood: {
    id: string;
    name: string;
    brand: string | null;
    referenceUnit: FoodUnitCode;
    referenceQuantity: number;
  } | null;
  ciqualReference: CiqualReferenceFood | null;
  previewCalories: number | null;
  previewProteinG: number | null;
  previewCarbsG: number | null;
  previewFatG: number | null;
  unitMismatchWarning: string | null;
}

export class MealAssistantError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = 'AI_ASSIST_ERROR') {
    super(message);
    this.name = 'MealAssistantError';
    this.status = status;
    this.code = code;
  }
}

async function defaultGeminiExtractor(input: {
  description: string;
  catalog: MealAssistCatalogItem[];
}): Promise<ExtractedMealItem[]> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!apiKey) {
    throw new MealAssistantError(
      'L’assistant Gemini n’est pas configuré sur cet environnement (GOOGLE_GENERATIVE_AI_API_KEY absente). La saisie manuelle reste pleinement disponible.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const modelId = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const catalogLines = input.catalog
    .slice(0, 120)
    .map(
      (f) =>
        `- id="${f.id}" | nom="${f.name}" | ref=${f.referenceQuantity} ${f.referenceUnit}`
    )
    .join('\n');

  const { output } = await generateText({
    model: google(modelId),
    output: Output.object({ schema: extractedMealSchema }),
    system: [
      'Tu es un assistant d’extraction structurée de repas pour NutriFit.',
      'Règles strictes :',
      '1. Ne calcule ni n’estime JAMAIS de calories ou de macronutriments.',
      '2. Décompose le texte en articles simples (query, quantity, unit).',
      '3. Mets dans `query` le NOM CANONIQUE propre en français au singulier SANS article ni quantité (ex. "Œuf" et non "Trois œufs", "Tomate" et non "une tomate", "Fromage râpé" et non "un peu de fromage râpé", "Huile d’olive" et non "un filet d’huile d’olive", "Sel", "Poivre").',
      '4. Si un aliment du catalogue fourni correspond clairement, renseigne son matchedFoodId exact et utilise une unité compatible. Sinon mets matchedFoodId à null.',
      '5. Pour les aliments liquides/huiles utilise ML/TBSP/TSP ; pour les solides pesés G ; pour les pièces comptables (œuf, tomate, banane, pomme) UNIT.',
    ].join('\n'),
    prompt: [
      `Description du repas : "${input.description}"`,
      '',
      'Catalogue de l’utilisateur :',
      catalogLines || '(Catalogue vide)',
    ].join('\n'),
  });

  return output.items;
}

function evaluateReferenceDeterministically(
  refFood: FoodNutritionReference,
  rawQuantity: number,
  rawUnit: FoodUnitCode
): {
  quantity: number;
  unit: FoodUnitCode;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  warning: string | null;
} {
  let quantity = rawQuantity;
  let unit = rawUnit;
  let warning: string | null = null;

  try {
    const calc = calculateFoodNutrition(refFood, quantity, unit);
    return {
      quantity,
      unit,
      calories: calc.calories,
      proteinG: calc.proteinG,
      carbsG: calc.carbsG,
      fatG: calc.fatG,
      warning,
    };
  } catch {
    // Cas fréquent : cuillère (TSP/TBSP) sur un aliment sec référencé en grammes avec portion définie (ex. sel, poivre, miel)
    if (
      isVolumeUnit(rawUnit) &&
      refFood.referenceUnit === 'G' &&
      refFood.servingSize &&
      refFood.servingUnit === 'G'
    ) {
      unit = 'PORTION';
      const calc = calculateFoodNutrition(refFood, quantity, unit);
      return {
        quantity,
        unit,
        calories: calc.calories,
        proteinG: calc.proteinG,
        carbsG: calc.carbsG,
        fatG: calc.fatG,
        warning: null,
      };
    }

    // Sinon repli propre sur l'unité de référence avec avertissement explicite
    unit = refFood.referenceUnit;
    quantity = rawQuantity;
    warning = `Unité ajustée sur ${refFood.referenceUnit} (unité de référence). Vérifiez la quantité.`;
    const calc = calculateFoodNutrition(refFood, quantity, unit as FoodUnit);
    return {
      quantity,
      unit,
      calories: calc.calories,
      proteinG: calc.proteinG,
      carbsG: calc.carbsG,
      fatG: calc.fatG,
      warning,
    };
  }
}

/**
 * Service d'assistance IA strictement non-autoritaire :
 * - Gemini ne reçoit QUE le texte du repas + noms/IDs du catalogue (jamais d'email/poids/tokens).
 * - Les calories et macros affichées proviennent TOUJOURS de calculs déterministes (`calculateFoodNutrition`)
 *   basés d'abord sur le catalogue Prisma de l'utilisateur, puis sur la table de référence locale ANSES-CIQUAL.
 */
export function createMealAssistantService(
  prisma: PrismaClient,
  userId: string,
  extractor: MealAssistExtractor = defaultGeminiExtractor
) {
  return {
    isConfigured(): boolean {
      return isGeminiConfigured();
    },

    async suggestFromDescription(description: string): Promise<{
      suggestions: MealAssistSuggestion[];
      disclaimer: string;
    }> {
      const foods = await prisma.food.findMany({
        where: { userId },
        orderBy: [{ isFavorite: 'desc' }, { name: 'asc' }],
        take: 150,
      });

      const catalog: MealAssistCatalogItem[] = foods.map((f) => ({
        id: f.id,
        name: f.name,
        referenceUnit: f.referenceUnit as FoodUnitCode,
        referenceQuantity: f.referenceQuantity,
      }));

      const extracted = await extractor({
        description: description.trim(),
        catalog,
      });

      const byId = new Map(foods.map((f) => [f.id, f]));

      const suggestions: MealAssistSuggestion[] = extracted.map((item) => {
        // 1. Correspondance dans le catalogue personnel de l'utilisateur
        let matched =
          item.matchedFoodId && byId.has(item.matchedFoodId)
            ? byId.get(item.matchedFoodId)!
            : null;

        if (!matched) {
          const normQuery = normalizeFrenchFoodQuery(item.query);
          if (normQuery) {
            matched =
              foods.find((f) => {
                const normFood = normalizeFrenchFoodQuery(f.name);
                return (
                  normFood === normQuery ||
                  (normQuery.length >= 3 && normFood.includes(normQuery)) ||
                  (normFood.length >= 3 && normQuery.includes(normFood))
                );
              }) ?? null;
          }
        }

        const matchedHasNutrition =
          matched !== null &&
          (matched.calories !== null ||
            matched.proteinG !== null ||
            matched.carbsG !== null ||
            matched.fatG !== null);

        if (matched && (matchedHasNutrition || !findCiqualReferenceFood(item.query))) {
          const evaluated = evaluateReferenceDeterministically(
            {
              name: matched.name,
              referenceQuantity: matched.referenceQuantity,
              referenceUnit: matched.referenceUnit as FoodUnitCode,
              servingSize: matched.servingSize,
              servingUnit: (matched.servingUnit as FoodUnitCode | null) ?? null,
              calories: matched.calories,
              proteinG: matched.proteinG,
              carbsG: matched.carbsG,
              fatG: matched.fatG,
              fiberG: matched.fiberG,
            },
            item.quantity,
            item.unit as FoodUnitCode
          );

          return {
            query: item.query,
            quantity: evaluated.quantity,
            unit: evaluated.unit,
            source: 'CATALOG',
            matchedFood: {
              id: matched.id,
              name: matched.name,
              brand: matched.brand,
              referenceUnit: matched.referenceUnit as FoodUnitCode,
              referenceQuantity: matched.referenceQuantity,
            },
            ciqualReference: null,
            previewCalories: evaluated.calories,
            previewProteinG: evaluated.proteinG,
            previewCarbsG: evaluated.carbsG,
            previewFatG: evaluated.fatG,
            unitMismatchWarning: evaluated.warning,
          };
        }

        // 2. Correspondance déterministe dans la table de référence locale ANSES-CIQUAL
        const ciqual = findCiqualReferenceFood(item.query);
        if (ciqual) {
          const evaluated = evaluateReferenceDeterministically(
            {
              name: ciqual.name,
              referenceQuantity: ciqual.referenceQuantity,
              referenceUnit: ciqual.referenceUnit,
              servingSize: ciqual.servingSize,
              servingUnit: ciqual.servingUnit,
              calories: ciqual.calories,
              proteinG: ciqual.proteinG,
              carbsG: ciqual.carbsG,
              fatG: ciqual.fatG,
              fiberG: ciqual.fiberG,
            },
            item.quantity,
            item.unit as FoodUnitCode
          );

          return {
            query: ciqual.name,
            quantity: evaluated.quantity,
            unit: evaluated.unit,
            source: 'CIQUAL',
            matchedFood: null,
            ciqualReference: ciqual,
            previewCalories: evaluated.calories,
            previewProteinG: evaluated.proteinG,
            previewCarbsG: evaluated.carbsG,
            previewFatG: evaluated.fatG,
            unitMismatchWarning: evaluated.warning,
          };
        }

        // 3. Aliment absent du catalogue et de la base CIQUAL -> valeurs laissées inconnues (null)
        return {
          query: item.query,
          quantity: item.quantity,
          unit: item.unit as FoodUnitCode,
          source: 'UNKNOWN',
          matchedFood: null,
          ciqualReference: null,
          previewCalories: null,
          previewProteinG: null,
          previewCarbsG: null,
          previewFatG: null,
          unitMismatchWarning: null,
        };
      });

      return {
        suggestions,
        disclaimer:
          'Vérifiez les aliments et quantités avant confirmation. Les valeurs nutritionnelles proviennent uniquement de votre catalogue et des références ANSES-CIQUAL.',
      };
    },
  };
}
