import type { FoodUnitCode } from './nutrition';
import {
  findCiqualReferenceFood,
  normalizeFrenchFoodQuery,
} from './ciqual-reference';

export interface LocalParsedMealItem {
  query: string;
  matchedFoodId: string | null;
  quantity: number;
  unit: FoodUnitCode;
  confident: boolean;
}

const WORD_NUMBERS: Record<string, number> = {
  un: 1,
  une: 1,
  demi: 0.5,
  'un demi': 0.5,
  'une demi': 0.5,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
};

/**
 * Parseur local 100 % déterministe (0 appel Gemini, 0 coût).
 * Permet :
 * 1) d'éviter tout appel Gemini quand tous les ingrédients sont déjà reconnus dans le catalogue / CIQUAL ;
 * 2) de fournir un repli fonctionnel gratuit lorsque le quota IA quotidien/mensuel est atteint ou sans clé API.
 */
export function parseMealDescriptionLocally(
  description: string,
  catalog: Array<{ id: string; name: string; referenceUnit: FoodUnitCode }>
): { items: LocalParsedMealItem[]; allConfident: boolean } {
  const rawSegments = description
    .split(/(?:,|;|\+|\n|\bet\b|\bavec\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .slice(0, 12);

  if (rawSegments.length === 0) {
    return { items: [], allConfident: false };
  }

  const items: LocalParsedMealItem[] = [];

  for (const segment of rawSegments) {
    const lower = segment
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    let quantity = 1;
    let unit: FoodUnitCode = 'UNIT';
    let rest = segment.trim();

    // 1. Forme numérique explicite avec unité : "150 g de poulet", "200ml lait", "1 c. à s. d'huile"
    const numUnitMatch =
      /^(\d+(?:[.,]\d+)?)\s*(g|gr|grammes?|kg|ml|cl|l|litres?|c\.?\s*a\s*s\.?|cuilleres?\s*a\s*soupe|c\.?\s*a\s*c\.?|cuilleres?\s*a\s*cafe|tasses?|portions?|tranches?|unites?)\b\s*(?:de\s+|d['’]\s*)?(.+)$/i.exec(
        lower
      );

    if (numUnitMatch) {
      const num = Number(numUnitMatch[1].replace(',', '.'));
      const rawUnit = numUnitMatch[2].toLowerCase().replace(/\s+/g, '');
      rest = numUnitMatch[3].trim();

      if (rawUnit === 'kg') {
        quantity = num * 1000;
        unit = 'G';
      } else if (rawUnit.startsWith('g')) {
        quantity = num;
        unit = 'G';
      } else if (rawUnit === 'cl') {
        quantity = num * 10;
        unit = 'ML';
      } else if (rawUnit === 'l' || rawUnit.startsWith('litre')) {
        quantity = num * 1000;
        unit = 'ML';
      } else if (rawUnit === 'ml') {
        quantity = num;
        unit = 'ML';
      } else if (rawUnit.includes('soupe') || rawUnit.includes('cas')) {
        quantity = num;
        unit = 'TBSP';
      } else if (rawUnit.includes('cafe') || rawUnit.includes('cac')) {
        quantity = num;
        unit = 'TSP';
      } else if (rawUnit.startsWith('tasse')) {
        quantity = num;
        unit = 'CUP';
      } else if (rawUnit.startsWith('portion')) {
        quantity = num;
        unit = 'PORTION';
      } else {
        quantity = num;
        unit = 'UNIT';
      }
    } else if (/^(?:un\s+)?filet\s+d['’\s]/i.test(lower)) {
      quantity = 1;
      unit = 'TBSP';
      rest = lower.replace(/^(?:un\s+)?filet\s+d['’\s]+/i, '').trim();
    } else if (/^(?:une\s+)?pincee\s+de\s+/i.test(lower)) {
      quantity = 1;
      unit = 'PORTION';
      rest = lower.replace(/^(?:une\s+)?pincee\s+de\s+/i, '').trim();
    } else if (/^un\s+peu\s+d(?:e\s+|['’])/i.test(lower)) {
      quantity = 1;
      unit = 'PORTION';
      rest = lower.replace(/^un\s+peu\s+d(?:e\s+|['’])\s*/i, '').trim();
    } else {
      // 2. Nombre en chiffres ou lettres sans unité explicite : "3 oeufs", "trois oeufs", "une tomate"
      const leadNum = /^(\d+(?:[.,]\d+)?)\s+(.+)$/.exec(lower);
      if (leadNum) {
        quantity = Number(leadNum[1].replace(',', '.'));
        unit = 'UNIT';
        rest = leadNum[2].trim();
      } else {
        const wordMatch =
          /^(un demi|une demi|un|une|demi|deux|trois|quatre|cinq|six|sept|huit)\s+(.+)$/i.exec(
            lower
          );
        if (wordMatch) {
          quantity = WORD_NUMBERS[wordMatch[1].toLowerCase()] ?? 1;
          unit = 'UNIT';
          rest = wordMatch[2].trim();
        } else {
          quantity = 1;
          unit = 'PORTION';
          rest = lower;
        }
      }
    }

    const cleaned = normalizeFrenchFoodQuery(rest);
    if (!cleaned) continue;

    // Rapprochement catalogue personnel
    const matchedCatalog =
      catalog.find((f) => {
        const normFood = normalizeFrenchFoodQuery(f.name);
        return (
          normFood === cleaned ||
          (cleaned.length >= 3 && normFood.includes(cleaned)) ||
          (normFood.length >= 3 && cleaned.includes(normFood))
        );
      }) ?? null;

    if (matchedCatalog) {
      items.push({
        query: matchedCatalog.name,
        matchedFoodId: matchedCatalog.id,
        quantity,
        unit,
        confident: true,
      });
      continue;
    }

    // Rapprochement table ANSES-CIQUAL
    const ciqual = findCiqualReferenceFood(cleaned);
    if (ciqual) {
      // Si l'utilisateur écrit "un peu de fromage râpé" -> utilise la portion CIQUAL (ex. 30 g)
      const resolvedUnit: FoodUnitCode =
        unit === 'UNIT' && !ciqual.servingSize ? ciqual.referenceUnit : unit;
      items.push({
        query: ciqual.name,
        matchedFoodId: null,
        quantity,
        unit: resolvedUnit,
        confident: true,
      });
      continue;
    }

    items.push({
      query: rest.charAt(0).toUpperCase() + rest.slice(1),
      matchedFoodId: null,
      quantity,
      unit,
      confident: false,
    });
  }

  const allConfident = items.length > 0 && items.every((i) => i.confident);
  return { items, allConfident };
}
