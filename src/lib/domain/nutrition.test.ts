import { describe, expect, it } from 'vitest';
import {
  IncompatibleUnitError,
  InvalidQuantityError,
  aggregateNutritionSnapshots,
  buildFoodEntrySnapshot,
  calculateFoodNutrition,
  convertQuantityToReferenceUnit,
  getCompatibleUnitsForFood,
  type FoodNutritionReference,
} from './nutrition';

const chickenBreast: FoodNutritionReference = {
  name: 'Blanc de poulet cuit',
  referenceQuantity: 100,
  referenceUnit: 'G',
  servingSize: 150,
  servingUnit: 'G',
  calories: 165,
  proteinG: 31,
  carbsG: 0,
  fatG: 3.6,
  fiberG: null,
};

const oliveOil: FoodNutritionReference = {
  name: 'Huile d’olive vierge extra',
  referenceQuantity: 100,
  referenceUnit: 'ML',
  calories: 820,
  proteinG: 0,
  carbsG: 0,
  fatG: 91.5,
  fiberG: 0,
};

const oatOmelette: FoodNutritionReference = {
  name: 'Omelette avoine',
  referenceQuantity: 1,
  referenceUnit: 'PORTION',
  servingSize: 280,
  servingUnit: 'G',
  calories: 520,
  proteinG: 34,
  carbsG: 62,
  fatG: 15,
  fiberG: 8,
};

describe('Moteur nutritionnel déterministe (Sprint 3)', () => {
  it('calcule précisément calories et macros pour une quantité simple en grammes', () => {
    const result = calculateFoodNutrition(chickenBreast, 150, 'G');
    expect(result.ratio).toBe(1.5);
    expect(result.calories).toBe(247.5);
    expect(result.proteinG).toBe(46.5);
    expect(result.carbsG).toBe(0);
    expect(result.fatG).toBe(5.4);
    // fiberG est null (inconnu) et ne doit jamais devenir 0
    expect(result.fiberG).toBeNull();
    expect(result.hasMissingNutrients).toBe(true);
    expect(result.missingFields).toEqual(['fiberG']);
  });

  it('gère les arrondis à 1 décimale sans dérive flottante', () => {
    const result = calculateFoodNutrition(chickenBreast, 33.33, 'G');
    expect(result.calories).toBe(55);
    expect(result.proteinG).toBe(10.3);
    expect(result.fatG).toBe(1.2);
  });

  it('effectue les conversions volumétriques exactes (ML, TSP, TBSP, CUP)', () => {
    // 1 c. à soupe = 15 ml -> 15 % de 100 ml
    const tbsp = calculateFoodNutrition(oliveOil, 1, 'TBSP');
    expect(tbsp.convertedToReferenceQuantity).toBe(15);
    expect(tbsp.calories).toBe(123);
    expect(tbsp.fatG).toBe(13.7);
    expect(tbsp.proteinG).toBe(0);
    expect(tbsp.hasMissingNutrients).toBe(false);

    // 2 c. à café = 10 ml
    expect(convertQuantityToReferenceUnit(2, 'TSP', oliveOil)).toBe(10);
    // 0.5 tasse = 120 ml
    expect(convertQuantityToReferenceUnit(0.5, 'CUP', oliveOil)).toBe(120);
  });

  it('convertit entre PORTION/UNIT et G dans les deux sens quand servingSize est défini', () => {
    // Référence 100 G, servingSize = 150 G -> 1 PORTION = 150 G
    const onePortion = calculateFoodNutrition(chickenBreast, 1, 'PORTION');
    expect(onePortion.convertedToReferenceQuantity).toBe(150);
    expect(onePortion.calories).toBe(247.5);
    expect(onePortion.proteinG).toBe(46.5);

    // Référence 1 PORTION (= 280 G) -> saisir 140 G = 0.5 portion
    const halfOmelette = calculateFoodNutrition(oatOmelette, 140, 'G');
    expect(halfOmelette.ratio).toBe(0.5);
    expect(halfOmelette.calories).toBe(260);
    expect(halfOmelette.proteinG).toBe(17);
  });

  it('rejette strictement les conversions d’unités incompatibles', () => {
    // G vers ML interdit sans densité explicite
    expect(() => calculateFoodNutrition(chickenBreast, 100, 'ML')).toThrow(
      IncompatibleUnitError
    );
    expect(() => calculateFoodNutrition(oliveOil, 100, 'G')).toThrow(
      IncompatibleUnitError
    );

    // PORTION sans servingSize défini -> interdit
    const noServingFood: FoodNutritionReference = {
      name: 'Riz cru',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 350,
    };
    expect(() => calculateFoodNutrition(noServingFood, 1, 'PORTION')).toThrow(
      IncompatibleUnitError
    );
  });

  it('rejette les quantités nulles, négatives ou non finies', () => {
    expect(() => calculateFoodNutrition(chickenBreast, 0, 'G')).toThrow(
      InvalidQuantityError
    );
    expect(() => calculateFoodNutrition(chickenBreast, -50, 'G')).toThrow(
      InvalidQuantityError
    );
    expect(() => calculateFoodNutrition(chickenBreast, Number.NaN, 'G')).toThrow(
      InvalidQuantityError
    );
  });

  it('liste uniquement les unités réellement compatibles pour un aliment', () => {
    expect(getCompatibleUnitsForFood(chickenBreast)).toEqual([
      'G',
      'UNIT',
      'PORTION',
    ]);
    expect(getCompatibleUnitsForFood(oliveOil)).toEqual([
      'ML',
      'TBSP',
      'TSP',
      'CUP',
    ]);
  });

  it('construit un snapshot complet et agrège correctement les données partielles / manquantes', () => {
    const snap1 = buildFoodEntrySnapshot(chickenBreast, 100, 'G');
    const snap2 = buildFoodEntrySnapshot(
      {
        name: 'Aliment partiel',
        referenceQuantity: 100,
        referenceUnit: 'G',
        calories: null,
        proteinG: 10,
        carbsG: null,
        fatG: null,
        fiberG: null,
      },
      100,
      'G'
    );

    const totals = aggregateNutritionSnapshots([snap1, snap2]);
    expect(totals.entryCount).toBe(2);
    // Calories : 165 + null => total 165 mais isPartial = true
    expect(totals.calories).toEqual({
      total: 165,
      knownCount: 1,
      missingCount: 1,
      isPartial: true,
    });
    // Protéines : 31 + 10 = 41 complet
    expect(totals.proteinG).toEqual({
      total: 41,
      knownCount: 2,
      missingCount: 0,
      isPartial: false,
    });
    // Fibres : null + null => total null (jamais 0 !)
    expect(totals.fiberG).toEqual({
      total: null,
      knownCount: 0,
      missingCount: 2,
      isPartial: false,
    });
  });
});
