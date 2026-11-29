// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
  formatBarcodeForDisplay,
  InvalidBarcodeError,
  isValidGtinChecksum,
  normalizeOpenFoodFactsProduct,
  parseBarcodeInput,
} from './barcode';

describe('Sprint 10 — Validation EAN/UPC/QR GS1 & normalisation nutritionnelle stricte', () => {
  it('valide les clés de contrôle EAN-13, EAN-8 et UPC-A et rejette les codes invalides', () => {
    expect(isValidGtinChecksum('3017620422003')).toBe(true);
    expect(isValidGtinChecksum('3017620422004')).toBe(false);
    expect(isValidGtinChecksum('96385074')).toBe(true);
    expect(isValidGtinChecksum('96385075')).toBe(false);
    expect(isValidGtinChecksum('012345678905')).toBe(true);
    expect(isValidGtinChecksum('2099999000014')).toBe(true);
    expect(isValidGtinChecksum('2099999000021')).toBe(true);

    const ean13 = parseBarcodeInput('3 017620-422003');
    expect(ean13.normalized).toBe('3017620422003');
    expect(ean13.format).toBe('EAN_13');

    const upca = parseBarcodeInput('012345678905');
    expect(upca.format).toBe('UPC_A');
    expect(upca.lookupCandidates).toContain('0012345678905');

    expect(formatBarcodeForDisplay('3017620422003')).toBe('3 017620 422003');

    expect(() => parseBarcodeInput('3017620422004')).toThrow(InvalidBarcodeError);
    expect(() => parseBarcodeInput('12345')).toThrow(InvalidBarcodeError);
    expect(() => parseBarcodeInput('https://example.com/no-gtin')).toThrow(
      InvalidBarcodeError
    );
  });

  it('extrait et valide un GTIN depuis un QR code GS1 Digital Link ou AI (01)', () => {
    const fromUrl = parseBarcodeInput(
      'https://id.gs1.org/01/03017620422003/10/LOT42'
    );
    expect(fromUrl.format).toBe('QR_GS1');
    expect(fromUrl.normalized).toBe('3017620422003');

    const fromAi = parseBarcodeInput('(01)03017620422003');
    expect(fromAi.format).toBe('QR_GS1');
    expect(fromAi.normalized).toBe('3017620422003');
  });

  it('normalise Open Food Facts sans jamais inventer de nutriment et distingue 0 de null', () => {
    const complete = normalizeOpenFoodFactsProduct(
      {
        code: '3017620422003',
        product_name_fr: 'Skyr Nature Bio 0% MG',
        brands: 'Les Éleveurs Bio, Autre',
        categories: 'Produits laitiers, Skyr',
        serving_size: '150 g (1 pot)',
        nutriscore_grade: 'a',
        nutriments: {
          'energy-kcal_100g': 58,
          proteins_100g: 11,
          carbohydrates_100g: 3.5,
          fat_100g: 0,
          fiber_100g: 0,
        },
      },
      '3017620422003',
      'EAN_13'
    );

    expect(complete).not.toBeNull();
    expect(complete?.productName).toBe('Skyr Nature Bio 0% MG');
    expect(complete?.brand).toBe('Les Éleveurs Bio');
    expect(complete?.servingSize).toBe(150);
    expect(complete?.servingUnit).toBe('G');
    expect(complete?.fatG).toBe(0);
    expect(complete?.fiberG).toBe(0);
    expect(complete?.nutriScore).toBe('A');
    expect(complete?.hasMissingNutrients).toBe(false);

    // Produit partiel : fibres absentes, lipides négatifs corrompus, énergie en kJ uniquement
    const partial = normalizeOpenFoodFactsProduct(
      {
        product_name: 'Boisson végétale',
        nutrition_data_per: '100ml',
        nutriments: {
          'energy-kj_100g': 209.2, // => 50 kcal
          proteins_100g: 3.1,
          carbohydrates_100g: 0,
          fat_100g: -2, // valeur invalide -> null
        },
      },
      '96385074',
      'EAN_8'
    );

    expect(partial?.referenceUnit).toBe('ML');
    expect(partial?.calories).toBe(50);
    expect(partial?.carbsG).toBe(0);
    expect(partial?.fatG).toBeNull();
    expect(partial?.fiberG).toBeNull();
    expect(partial?.hasMissingNutrients).toBe(true);
    expect(partial?.missingFields).toEqual(['fatG', 'fiberG']);
  });
});
