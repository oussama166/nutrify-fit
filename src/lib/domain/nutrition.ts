/**
 * Moteur nutritionnel déterministe — NutriFit (Sprint 3).
 *
 * Règles métier strictes :
 * - Aucune IA, aucune valeur inventée.
 * - Distinction stricte entre valeur inconnue (`null`) et zéro (`0`).
 * - Conversions d'unités documentées uniquement :
 *   1. Identité (ex. G -> G, ML -> ML, PORTION -> PORTION).
 *   2. Famille volumétrique exacte :
 *      - ML   = 1 ml
 *      - TSP  = 5 ml  (cuillère à café standard)
 *      - TBSP = 15 ml (cuillère à soupe standard)
 *      - CUP  = 240 ml (tasse métrique standard)
 *   3. Passerelle portion/unité (`PORTION` ou `UNIT`) <-> masse/volume (`G` ou famille volume)
 *      UNIQUEMENT si l'aliment définit explicitement `servingSize > 0` et `servingUnit`.
 *   4. Toute conversion entre unités incompatibles (ex. G <-> ML sans densité explicite,
 *      ou PORTION <-> G sans `servingSize`) lève une erreur typée `IncompatibleUnitError`.
 */

export type FoodUnitCode = 'G' | 'ML' | 'UNIT' | 'PORTION' | 'TBSP' | 'TSP' | 'CUP';

export const FOOD_UNIT_LABELS: Record<FoodUnitCode, string> = {
  G: 'Grammes (g)',
  ML: 'Millilitres (ml)',
  UNIT: 'Unité(s)',
  PORTION: 'Portion(s)',
  TBSP: 'Cuillère à soupe (15 ml)',
  TSP: 'Cuillère à café (5 ml)',
  CUP: 'Tasse (240 ml)',
};

export const FOOD_UNIT_SHORT_LABELS: Record<FoodUnitCode, string> = {
  G: 'g',
  ML: 'ml',
  UNIT: 'unité',
  PORTION: 'portion',
  TBSP: 'c. à s.',
  TSP: 'c. à c.',
  CUP: 'tasse',
};

const VOLUME_TO_ML: Partial<Record<FoodUnitCode, number>> = {
  ML: 1,
  TSP: 5,
  TBSP: 15,
  CUP: 240,
};

export function isVolumeUnit(unit: FoodUnitCode): boolean {
  return VOLUME_TO_ML[unit] !== undefined;
}

export function isServingUnit(unit: FoodUnitCode): boolean {
  return unit === 'PORTION' || unit === 'UNIT';
}

export class InvalidQuantityError extends Error {
  readonly code = 'INVALID_QUANTITY';
  constructor(message: string) {
    super(message);
    this.name = 'InvalidQuantityError';
  }
}

export class IncompatibleUnitError extends Error {
  readonly code = 'INCOMPATIBLE_UNIT';
  readonly fromUnit: FoodUnitCode;
  readonly toUnit: FoodUnitCode;

  constructor(fromUnit: FoodUnitCode, toUnit: FoodUnitCode, detail?: string) {
    super(
      detail ??
        `Conversion impossible entre ${FOOD_UNIT_LABELS[fromUnit]} et ${FOOD_UNIT_LABELS[toUnit]} sans équivalence explicite.`
    );
    this.name = 'IncompatibleUnitError';
    this.fromUnit = fromUnit;
    this.toUnit = toUnit;
  }
}

export interface FoodNutritionReference {
  name: string;
  referenceQuantity: number;
  referenceUnit: FoodUnitCode;
  servingSize?: number | null;
  servingUnit?: FoodUnitCode | null;
  calories?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  fiberG?: number | null;
}

export type NutrientField = 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG';

export interface CalculatedNutrition {
  quantity: number;
  unit: FoodUnitCode;
  convertedToReferenceQuantity: number;
  ratio: number;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  missingFields: NutrientField[];
  hasMissingNutrients: boolean;
}

export interface FoodEntrySnapshotPayload {
  foodNameSnapshot: string;
  quantity: number;
  unit: FoodUnitCode;
  referenceQuantitySnapshot: number;
  referenceUnitSnapshot: FoodUnitCode;
  caloriesSnapshot: number | null;
  proteinGSnapshot: number | null;
  carbsGSnapshot: number | null;
  fatGSnapshot: number | null;
  fiberGSnapshot: number | null;
}

export interface NutrientAggregate {
  total: number | null;
  knownCount: number;
  missingCount: number;
  isPartial: boolean;
}

export interface NutritionTotals {
  entryCount: number;
  calories: NutrientAggregate;
  proteinG: NutrientAggregate;
  carbsG: NutrientAggregate;
  fatG: NutrientAggregate;
  fiberG: NutrientAggregate;
}

/** Arrondi déterministe à 1 décimale (évite les artefacts IEEE-754 comme 46.50000000000001). */
export function roundNutrient(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function convertDirectUnits(
  quantity: number,
  fromUnit: FoodUnitCode,
  toUnit: FoodUnitCode
): number | null {
  if (fromUnit === toUnit) {
    return quantity;
  }

  const fromMl = VOLUME_TO_ML[fromUnit];
  const toMl = VOLUME_TO_ML[toUnit];
  if (fromMl !== undefined && toMl !== undefined) {
    return (quantity * fromMl) / toMl;
  }

  return null;
}

/**
 * Convertit une quantité consommée (`quantity`, `unit`) vers l'unité de référence de l'aliment.
 * Lève `InvalidQuantityError` ou `IncompatibleUnitError` si les données ou unités sont invalides.
 */
export function convertQuantityToReferenceUnit(
  quantity: number,
  unit: FoodUnitCode,
  food: Pick<
    FoodNutritionReference,
    'referenceQuantity' | 'referenceUnit' | 'servingSize' | 'servingUnit'
  >
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new InvalidQuantityError('La quantité consommée doit être un nombre strictement positif.');
  }
  if (!Number.isFinite(food.referenceQuantity) || food.referenceQuantity <= 0) {
    throw new InvalidQuantityError(
      'La quantité de référence de l’aliment doit être un nombre strictement positif.'
    );
  }

  // 1. Conversion directe (même unité ou même famille volumétrique)
  const direct = convertDirectUnits(quantity, unit, food.referenceUnit);
  if (direct !== null) {
    return direct;
  }

  // 2. Passerelle via servingSize / servingUnit si définie sur l'aliment
  const hasServingBridge =
    typeof food.servingSize === 'number' &&
    Number.isFinite(food.servingSize) &&
    food.servingSize > 0 &&
    food.servingUnit != null;

  if (hasServingBridge) {
    const servingSize = food.servingSize as number;
    const servingUnit = food.servingUnit as FoodUnitCode;

    // Cas A : l'utilisateur saisit en PORTION/UNIT, la référence est en G ou volume compatible avec servingUnit
    if (isServingUnit(unit) && !isServingUnit(food.referenceUnit)) {
      const convertedFromServing = convertDirectUnits(
        quantity * servingSize,
        servingUnit,
        food.referenceUnit
      );
      if (convertedFromServing !== null) {
        return convertedFromServing;
      }
    }

    // Cas B : la référence de l'aliment est en PORTION/UNIT (ex. 1 portion = 280 g), l'utilisateur saisit en G ou volume compatible
    if (!isServingUnit(unit) && isServingUnit(food.referenceUnit)) {
      const quantityInServingUnit = convertDirectUnits(quantity, unit, servingUnit);
      if (quantityInServingUnit !== null) {
        // Ex. 140 g / 280 g par portion = 0.5 portion (x referenceQuantity=1)
        return (quantityInServingUnit / servingSize) * food.referenceQuantity;
      }
    }
  }

  throw new IncompatibleUnitError(unit, food.referenceUnit);
}

/**
 * Retourne la liste des unités compatibles avec un aliment donné (pour guider l'UI).
 */
export function getCompatibleUnitsForFood(
  food: Pick<
    FoodNutritionReference,
    'referenceQuantity' | 'referenceUnit' | 'servingSize' | 'servingUnit'
  >
): FoodUnitCode[] {
  const allUnits: FoodUnitCode[] = ['G', 'ML', 'UNIT', 'PORTION', 'TBSP', 'TSP', 'CUP'];
  return allUnits.filter((candidate) => {
    try {
      convertQuantityToReferenceUnit(1, candidate, food);
      return true;
    } catch {
      return false;
    }
  });
}

function scaleNullableNutrient(
  referenceValue: number | null | undefined,
  ratio: number
): number | null {
  if (referenceValue === null || referenceValue === undefined) {
    return null;
  }
  if (!Number.isFinite(referenceValue) || referenceValue < 0) {
    return null;
  }
  if (referenceValue === 0) {
    return 0;
  }
  return roundNutrient(referenceValue * ratio);
}

/**
 * Calcule de manière 100 % déterministe les calories et macros pour une quantité donnée.
 * Ne transforme jamais `null` (inconnu) en `0`.
 */
export function calculateFoodNutrition(
  food: FoodNutritionReference,
  quantity: number,
  unit: FoodUnitCode
): CalculatedNutrition {
  const converted = convertQuantityToReferenceUnit(quantity, unit, food);
  const ratio = converted / food.referenceQuantity;

  const calories = scaleNullableNutrient(food.calories, ratio);
  const proteinG = scaleNullableNutrient(food.proteinG, ratio);
  const carbsG = scaleNullableNutrient(food.carbsG, ratio);
  const fatG = scaleNullableNutrient(food.fatG, ratio);
  const fiberG = scaleNullableNutrient(food.fiberG, ratio);

  const missingFields: NutrientField[] = [];
  if (calories === null) missingFields.push('calories');
  if (proteinG === null) missingFields.push('proteinG');
  if (carbsG === null) missingFields.push('carbsG');
  if (fatG === null) missingFields.push('fatG');
  if (fiberG === null) missingFields.push('fiberG');

  return {
    quantity,
    unit,
    convertedToReferenceQuantity: roundNutrient(converted),
    ratio,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    missingFields,
    hasMissingNutrients: missingFields.length > 0,
  };
}

/**
 * Construit le snapshot nutritionnel immuable destiné à être persisté dans `FoodEntry`.
 */
export function buildFoodEntrySnapshot(
  food: FoodNutritionReference,
  quantity: number,
  unit: FoodUnitCode
): FoodEntrySnapshotPayload {
  const computed = calculateFoodNutrition(food, quantity, unit);
  return {
    foodNameSnapshot: food.name,
    quantity,
    unit,
    referenceQuantitySnapshot: food.referenceQuantity,
    referenceUnitSnapshot: food.referenceUnit,
    caloriesSnapshot: computed.calories,
    proteinGSnapshot: computed.proteinG,
    carbsGSnapshot: computed.carbsG,
    fatGSnapshot: computed.fatG,
    fiberGSnapshot: computed.fiberG,
  };
}

function aggregateField(values: Array<number | null | undefined>): NutrientAggregate {
  let sum = 0;
  let knownCount = 0;
  let missingCount = 0;

  for (const val of values) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      missingCount += 1;
    } else {
      sum += val;
      knownCount += 1;
    }
  }

  return {
    total: knownCount > 0 ? roundNutrient(sum) : null,
    knownCount,
    missingCount,
    isPartial: knownCount > 0 && missingCount > 0,
  };
}

export interface SnapshotLike {
  caloriesSnapshot: number | null;
  proteinGSnapshot: number | null;
  carbsGSnapshot: number | null;
  fatGSnapshot: number | null;
  fiberGSnapshot: number | null;
}

/**
 * Agrège une liste d'entrées consommées (`FoodEntry`) sans jamais convertir
 * des données inconnues en zéro silencieux.
 */
export function aggregateNutritionSnapshots(entries: SnapshotLike[]): NutritionTotals {
  return {
    entryCount: entries.length,
    calories: aggregateField(entries.map((e) => e.caloriesSnapshot)),
    proteinG: aggregateField(entries.map((e) => e.proteinGSnapshot)),
    carbsG: aggregateField(entries.map((e) => e.carbsGSnapshot)),
    fatG: aggregateField(entries.map((e) => e.fatGSnapshot)),
    fiberG: aggregateField(entries.map((e) => e.fiberGSnapshot)),
  };
}
