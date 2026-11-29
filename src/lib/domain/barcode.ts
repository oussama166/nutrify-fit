import type { FoodUnitCode } from '@/lib/domain/nutrition';

export type BarcodeFormatCode = 'EAN_13' | 'EAN_8' | 'UPC_A' | 'QR_GS1';

export interface ParsedBarcode {
  raw: string;
  normalized: string;
  format: BarcodeFormatCode;
  lookupCandidates: string[];
}

export class InvalidBarcodeError extends Error {
  readonly code = 'INVALID_BARCODE';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidBarcodeError';
  }
}

export interface NormalizedScannedProduct {
  barcode: string;
  barcodeFormat: BarcodeFormatCode;
  source: 'USER_CATALOG' | 'OPEN_FOOD_FACTS' | 'OPEN_FOOD_FACTS_CACHE';
  foodId?: string;
  externalId?: string | null;
  productName: string;
  brand: string | null;
  category: string | null;
  referenceQuantity: number;
  referenceUnit: FoodUnitCode;
  servingSize: number | null;
  servingUnit: FoodUnitCode | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  nutriScore: 'A' | 'B' | 'C' | 'D' | 'E' | null;
  imageUrl: string | null;
  missingFields: Array<'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'>;
  hasMissingNutrients: boolean;
}

/**
 * Vérifie la clé de contrôle standard GS1 (Modulo 10, pondérations 3/1 depuis la droite)
 * pour EAN-8, UPC-A (12 chiffres), EAN-13 (13 chiffres) et GTIN-14 (14 chiffres).
 */
export function isValidGtinChecksum(digits: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(digits)) {
    return false;
  }

  const checkDigit = Number(digits[digits.length - 1]);
  const body = digits.slice(0, -1);
  let sum = 0;

  for (let i = 0; i < body.length; i += 1) {
    const digit = Number(body[body.length - 1 - i]);
    const weight = i % 2 === 0 ? 3 : 1;
    sum += digit * weight;
  }

  const expected = (10 - (sum % 10)) % 10;
  return expected === checkDigit;
}

/**
 * Extrait un GTIN depuis un contenu QR (GS1 Digital Link URL ou AI (01)...).
 */
function extractGtinFromQr(raw: string): string | null {
  const trimmed = raw.trim();

  // 1. GS1 Digital Link : https://.../01/03017620422003...
  const urlMatch = trimmed.match(/\/01\/(\d{12,14}|\d{8})(?:[/?#]|$)/i);
  if (urlMatch) {
    return urlMatch[1];
  }

  // 2. Format humain GS1 : (01)03017620422003
  const aiParenMatch = trimmed.match(/\(01\)\s*(\d{12,14}|\d{8})(?:\D|$)/);
  if (aiParenMatch) {
    return aiParenMatch[1];
  }

  // 3. Chaîne brute GS1 commençant par 01 + GTIN-14
  const rawGs1Match = trimmed.match(/^01(\d{14})(?:\D|$)/);
  if (rawGs1Match) {
    return rawGs1Match[1];
  }

  return null;
}

function normalizeGtin14ToCanonical(gtin14: string): string {
  // Un GTIN-14 commençant par "0" correspond directement à un EAN-13
  if (gtin14.length === 14 && gtin14.startsWith('0')) {
    const as13 = gtin14.slice(1);
    if (isValidGtinChecksum(as13)) {
      return as13;
    }
  }
  return gtin14;
}

/**
 * Parse et valide strictement un code-barres EAN-13, EAN-8, UPC-A ou un QR code GS1.
 * Rejette tout code de format ou de clé de contrôle invalide.
 */
export function parseBarcodeInput(rawInput: string): ParsedBarcode {
  const raw = rawInput.trim();
  if (!raw) {
    throw new InvalidBarcodeError('Veuillez saisir ou scanner un code-barres.');
  }

  // Détection QR GS1 si non purement numérique/espaces/tirets
  const cleanedDigits = raw.replace(/[\s-]+/g, '');
  const isPureDigits = /^\d+$/.test(cleanedDigits);

  if (!isPureDigits) {
    const extracted = extractGtinFromQr(raw);
    if (!extracted || !isValidGtinChecksum(extracted)) {
      throw new InvalidBarcodeError(
        'Code non reconnu. Scannez un code-barres EAN-13, EAN-8, UPC-A ou un QR code GS1 contenant un GTIN valide.'
      );
    }
    const canonical = normalizeGtin14ToCanonical(extracted);
    const candidates = Array.from(new Set([canonical, extracted]));
    return {
      raw,
      normalized: canonical,
      format: 'QR_GS1',
      lookupCandidates: candidates,
    };
  }

  if (cleanedDigits.length === 13) {
    if (!isValidGtinChecksum(cleanedDigits)) {
      throw new InvalidBarcodeError(
        'Code EAN-13 invalide (clé de contrôle incorrecte).'
      );
    }
    return {
      raw,
      normalized: cleanedDigits,
      format: 'EAN_13',
      lookupCandidates: [cleanedDigits],
    };
  }

  if (cleanedDigits.length === 8) {
    if (!isValidGtinChecksum(cleanedDigits)) {
      throw new InvalidBarcodeError(
        'Code EAN-8 invalide (clé de contrôle incorrecte).'
      );
    }
    return {
      raw,
      normalized: cleanedDigits,
      format: 'EAN_8',
      lookupCandidates: [cleanedDigits],
    };
  }

  if (cleanedDigits.length === 12) {
    if (!isValidGtinChecksum(cleanedDigits)) {
      throw new InvalidBarcodeError(
        'Code UPC-A invalide (clé de contrôle incorrecte).'
      );
    }
    const asEan13 = `0${cleanedDigits}`;
    return {
      raw,
      normalized: cleanedDigits,
      format: 'UPC_A',
      lookupCandidates: [cleanedDigits, asEan13],
    };
  }

  if (cleanedDigits.length === 14 && isValidGtinChecksum(cleanedDigits)) {
    const canonical = normalizeGtin14ToCanonical(cleanedDigits);
    return {
      raw,
      normalized: canonical,
      format: 'QR_GS1',
      lookupCandidates: Array.from(new Set([canonical, cleanedDigits])),
    };
  }

  throw new InvalidBarcodeError(
    'Format de code-barres non pris en charge (attendu : EAN-13, EAN-8, UPC-A ou QR GS1).'
  );
}

/**
 * Formate lisiblement un code-barres pour l'affichage UI (ex. "3 017620 422003").
 */
export function formatBarcodeForDisplay(barcode: string): string {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length === 13) {
    return `${digits[0]} ${digits.slice(1, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 12) {
    return `${digits[0]} ${digits.slice(1, 6)} ${digits.slice(6, 11)} ${digits[11]}`;
  }
  if (digits.length === 8) {
    return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  }
  return barcode;
}

function toSafeNonNegative(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 10) / 10;
}

function parseServing(
  servingQuantity: unknown,
  servingQuantityUnit: unknown,
  servingSizeText: unknown
): { size: number | null; unit: FoodUnitCode | null } {
  const directSize = toSafeNonNegative(servingQuantity);
  const rawUnit =
    typeof servingQuantityUnit === 'string'
      ? servingQuantityUnit.trim().toLowerCase()
      : '';

  if (directSize && directSize > 0) {
    if (rawUnit === 'ml' || rawUnit === 'cl' || rawUnit === 'l') {
      const ml =
        rawUnit === 'l'
          ? directSize * 1000
          : rawUnit === 'cl'
            ? directSize * 10
            : directSize;
      return { size: Math.round(ml * 10) / 10, unit: 'ML' };
    }
    if (rawUnit === 'g' || rawUnit === '' || rawUnit === 'gr') {
      return { size: directSize, unit: 'G' };
    }
  }

  if (typeof servingSizeText === 'string' && servingSizeText.trim()) {
    const match = servingSizeText.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|ml|cl|l)\b/i);
    if (match) {
      const val = Number(match[1].replace(',', '.'));
      const unitToken = match[2].toLowerCase();
      if (Number.isFinite(val) && val > 0) {
        if (unitToken === 'ml' || unitToken === 'cl' || unitToken === 'l') {
          const ml =
            unitToken === 'l' ? val * 1000 : unitToken === 'cl' ? val * 10 : val;
          return { size: Math.round(ml * 10) / 10, unit: 'ML' };
        }
        return { size: Math.round(val * 10) / 10, unit: 'G' };
      }
    }
  }

  return { size: null, unit: null };
}

function parseNutriScore(raw: unknown): 'A' | 'B' | 'C' | 'D' | 'E' | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (
    upper === 'A' ||
    upper === 'B' ||
    upper === 'C' ||
    upper === 'D' ||
    upper === 'E'
  ) {
    return upper;
  }
  return null;
}

export function computeMissingNutrientFields(values: {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
}): Array<'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'> {
  const missing: Array<'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'> = [];
  if (values.calories === null) missing.push('calories');
  if (values.proteinG === null) missing.push('proteinG');
  if (values.carbsG === null) missing.push('carbsG');
  if (values.fatG === null) missing.push('fatG');
  if (values.fiberG === null) missing.push('fiberG');
  return missing;
}

export interface OpenFoodFactsRawProduct {
  code?: string;
  product_name?: string;
  product_name_fr?: string;
  generic_name?: string;
  generic_name_fr?: string;
  brands?: string;
  categories?: string;
  nutrition_data_per?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  serving_quantity_unit?: string;
  nutriscore_grade?: string;
  image_front_small_url?: string;
  image_url?: string;
  nutriments?: Record<string, unknown>;
}

/**
 * Normalise un produit brut Open Food Facts v2 sans JAMAIS inventer de valeur.
 * Toute donnée absente, non numérique ou négative devient explicitement `null`.
 */
export function normalizeOpenFoodFactsProduct(
  raw: OpenFoodFactsRawProduct,
  barcode: string,
  barcodeFormat: BarcodeFormatCode
): NormalizedScannedProduct | null {
  const name = (
    raw.product_name_fr ||
    raw.product_name ||
    raw.generic_name_fr ||
    raw.generic_name ||
    ''
  ).trim();

  if (!name) {
    return null;
  }

  const nutriments = raw.nutriments ?? {};
  const directKcal = toSafeNonNegative(nutriments['energy-kcal_100g']);
  const directKj = toSafeNonNegative(nutriments['energy-kj_100g']);
  const calories =
    directKcal !== null
      ? directKcal
      : directKj !== null
        ? Math.round((directKj / 4.184) * 10) / 10
        : null;

  const proteinG = toSafeNonNegative(nutriments['proteins_100g']);
  const carbsG = toSafeNonNegative(nutriments['carbohydrates_100g']);
  const fatG = toSafeNonNegative(nutriments['fat_100g']);
  const fiberG = toSafeNonNegative(nutriments['fiber_100g']);

  const serving = parseServing(
    raw.serving_quantity,
    raw.serving_quantity_unit,
    raw.serving_size
  );

  // Détermine l'unité de référence 100g ou 100ml si explicitement indiquée en ml
  const referenceUnit: FoodUnitCode =
    typeof raw.nutrition_data_per === 'string' &&
    raw.nutrition_data_per.toLowerCase().includes('ml')
      ? 'ML'
      : 'G';

  const brand =
    typeof raw.brands === 'string' && raw.brands.trim()
      ? raw.brands.split(',')[0].trim().slice(0, 100)
      : null;

  const category =
    typeof raw.categories === 'string' && raw.categories.trim()
      ? raw.categories.split(',')[0].trim().slice(0, 80)
      : null;

  const missingFields = computeMissingNutrientFields({
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
  });

  return {
    barcode,
    barcodeFormat,
    source: 'OPEN_FOOD_FACTS',
    externalId: raw.code ?? barcode,
    productName: name.slice(0, 140),
    brand,
    category,
    referenceQuantity: 100,
    referenceUnit,
    servingSize: serving.size,
    servingUnit: serving.unit,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    nutriScore: parseNutriScore(raw.nutriscore_grade),
    imageUrl:
      typeof raw.image_front_small_url === 'string' &&
      raw.image_front_small_url.startsWith('https://')
        ? raw.image_front_small_url
        : null,
    missingFields,
    hasMissingNutrients: missingFields.length > 0,
  };
}
