import { getDayDateForInstant } from './date';

export interface ParsedAppleHealthWeight {
  kind: 'weight';
  weightKg: number;
  dayDate: string;
  measuredAtIso: string;
  idempotencyKey: string;
}

export interface ParsedAppleHealthWater {
  kind: 'water';
  amountMl: number;
  dayDate: string;
  loggedAtIso: string;
  idempotencyKey: string;
}

export interface AppleHealthParseResult {
  weights: ParsedAppleHealthWeight[];
  waters: ParsedAppleHealthWater[];
  ignoredCount: number;
  truncated: boolean;
}

export const APPLE_HEALTH_MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 Mo
export const APPLE_HEALTH_MAX_RECORDS = 500;

function extractXmlAttribute(tag: string, name: string): string | null {
  const regex = new RegExp(`\\b${name}="([^"]*)"`);
  const match = regex.exec(tag);
  return match ? match[1] : null;
}

function parseAppleDate(raw: string): Date | null {
  // Format Apple Santé XML : "2026-12-01 07:35:00 +0100" ou ISO 8601
  const normalized = raw.trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/, '$1T$2$3:$4');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function convertWeightToKg(value: number, unit: string): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const u = unit.trim().toLowerCase();
  let kg: number;
  if (u === 'kg') kg = value;
  else if (u === 'lb' || u === 'lbs') kg = value * 0.45359237;
  else if (u === 'g') kg = value / 1000;
  else return null;

  const rounded = Math.round(kg * 100) / 100;
  if (rounded < 20 || rounded > 350) return null;
  return rounded;
}

function convertWaterToMl(value: number, unit: string): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const u = unit.trim().toLowerCase();
  let ml: number;
  if (u === 'ml') ml = value;
  else if (u === 'l') ml = value * 1000;
  else if (u === 'fl_oz_us' || u === 'oz' || u === 'fl oz') ml = value * 29.5735;
  else return null;

  const rounded = Math.round(ml);
  if (rounded < 10 || rounded > 5000) return null;
  return rounded;
}

/**
 * Parseur borné et déterministe d'un extrait XML Apple Santé (`<Record .../>`)
 * ou d'un JSON généré par Raccourcis iOS (`{ records: [...] }`).
 * Aucune exécution de script ni accès réseau.
 */
export function parseAppleHealthPayload(
  rawContent: string,
  timezone: string
): AppleHealthParseResult {
  const weights: ParsedAppleHealthWeight[] = [];
  const waters: ParsedAppleHealthWater[] = [];
  let ignoredCount = 0;
  let truncated = false;

  const trimmed = rawContent.trim();
  if (!trimmed) {
    return { weights, waters, ignoredCount, truncated };
  }

  const pushRecord = (type: string, valueNum: number, unit: string, dateRaw: string) => {
    if (weights.length + waters.length >= APPLE_HEALTH_MAX_RECORDS) {
      truncated = true;
      return;
    }
    const dt = parseAppleDate(dateRaw);
    if (!dt) {
      ignoredCount += 1;
      return;
    }
    const dayDate = getDayDateForInstant(dt, timezone);
    const iso = dt.toISOString();

    if (type === 'HKQuantityTypeIdentifierBodyMass' || type === 'weight') {
      const kg = convertWeightToKg(valueNum, unit);
      if (kg === null) {
        ignoredCount += 1;
        return;
      }
      weights.push({
        kind: 'weight',
        weightKg: kg,
        dayDate,
        measuredAtIso: iso,
        idempotencyKey: `ah:weight:${iso}:${kg}`,
      });
    } else if (type === 'HKQuantityTypeIdentifierDietaryWater' || type === 'water') {
      const ml = convertWaterToMl(valueNum, unit);
      if (ml === null) {
        ignoredCount += 1;
        return;
      }
      waters.push({
        kind: 'water',
        amountMl: ml,
        dayDate,
        loggedAtIso: iso,
        idempotencyKey: `ah:water:${iso}:${ml}`,
      });
    } else {
      ignoredCount += 1;
    }
  };

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as
      | { records?: Array<Record<string, unknown>> }
      | Array<Record<string, unknown>>;
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.records)
        ? parsed.records
        : [];
    for (const item of list) {
      const type = String(item.type ?? '');
      const valueNum = Number(item.value);
      const unit = String(item.unit ?? '');
      const dateRaw = String(item.startDate ?? item.date ?? '');
      pushRecord(type, valueNum, unit, dateRaw);
    }
    return { weights, waters, ignoredCount, truncated };
  }

  // Extraction linéaire sans backtracking dangereux des balises <Record ... />
  const recordRe = /<Record\s+[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = recordRe.exec(trimmed)) !== null) {
    const tag = match[0];
    const type = extractXmlAttribute(tag, 'type') ?? '';
    const rawVal = extractXmlAttribute(tag, 'value') ?? '';
    const unit = extractXmlAttribute(tag, 'unit') ?? '';
    const startDate = extractXmlAttribute(tag, 'startDate') ?? '';
    pushRecord(type, Number(rawVal), unit, startDate);
  }

  return { weights, waters, ignoredCount, truncated };
}
