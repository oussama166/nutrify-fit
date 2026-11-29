/**
 * Logique métier déterministe pour l'hydratation, le poids et les statistiques (Sprint 6).
 *
 * Conversions documentées et exactes :
 * - Eau   : 1 fl oz (US) = 29.5735 ml (stockage canonique en millilitres entiers `amountMl`)
 * - Poids : 1 lb = 0.45359237 kg (stockage canonique en kilogrammes `weightKg`)
 *
 * Honnêteté des tendances :
 * - 0 mesure  -> statut 'empty' (aucune tendance affichée)
 * - 1 mesure  -> statut 'single_point' (delta = null, pas de tendance trompeuse)
 * - >=2       -> statut 'trend' (variation réelle entre première et dernière mesure de la période)
 */

import { shiftDayDate } from './date';

export const ML_PER_FL_OZ = 29.5735;
export const KG_PER_LB = 0.45359237;

export type WaterUnitCode = 'ML' | 'OZ';
export type WeightUnitCode = 'KG' | 'LB';
export type StatsPeriod = '7d' | '30d' | '90d' | 'all';

export function round1(val: number): number {
  return Math.round((val + Number.EPSILON) * 10) / 10;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function ozToMl(oz: number): number {
  if (!Number.isFinite(oz) || oz <= 0) {
    throw new Error('La quantité en fl oz doit être strictement positive.');
  }
  return Math.round(oz * ML_PER_FL_OZ);
}

export function mlToOz(ml: number): number {
  if (!Number.isFinite(ml) || ml < 0) return 0;
  return round1(ml / ML_PER_FL_OZ);
}

export function toCanonicalWaterMl(amount: number, unit: WaterUnitCode): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('La quantité d’eau doit être strictement positive.');
  }
  return unit === 'OZ' ? ozToMl(amount) : Math.round(amount);
}

export function formatWaterAmount(ml: number, unit: WaterUnitCode): string {
  if (unit === 'OZ') {
    return `${mlToOz(ml).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} oz`;
  }
  return `${Math.round(ml).toLocaleString('fr-FR')} ml`;
}

export function lbToKg(lb: number): number {
  if (!Number.isFinite(lb) || lb <= 0) {
    throw new Error('Le poids en lb doit être strictement positif.');
  }
  return round2(lb * KG_PER_LB);
}

export function kgToLb(kg: number): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  return round1(kg / KG_PER_LB);
}

export function toCanonicalWeightKg(weight: number, unit: WeightUnitCode): number {
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new Error('Le poids doit être strictement positif.');
  }
  return unit === 'LB' ? lbToKg(weight) : round2(weight);
}

export function formatWeightValue(kg: number, unit: WeightUnitCode): string {
  const val = unit === 'LB' ? kgToLb(kg) : round1(kg);
  const label = unit === 'LB' ? 'lb' : 'kg';
  return `${val.toFixed(1).replace('.', ',')} ${label}`;
}

export function getPeriodDaysCount(period: Exclude<StatsPeriod, 'all'>): number {
  switch (period) {
    case '7d':
      return 7;
    case '30d':
      return 30;
    case '90d':
      return 90;
  }
}

export function getPeriodStartDayDate(
  endDayDate: string,
  period: Exclude<StatsPeriod, 'all'>
): string {
  const days = getPeriodDaysCount(period);
  return shiftDayDate(endDayDate, -(days - 1));
}

export interface DailyWaterPoint {
  dayDate: string;
  shortLabel: string;
  totalMl: number;
  targetMl: number;
  pct: number;
  entryCount: number;
  goalReached: boolean;
}

export interface WaterPeriodSummary {
  daysCount: number;
  loggedDaysCount: number;
  goalReachedDaysCount: number;
  averageMlAllDays: number;
  averageMlLoggedDays: number | null;
  series: DailyWaterPoint[];
}

export function formatShortDateLabel(dayDate: string): string {
  const [, m, d] = dayDate.split('-');
  return `${d}/${m}`;
}

export function buildWaterDailySeries(
  entries: Array<{ dayDate: string; amountMl: number }>,
  endDayDate: string,
  periodDays: number,
  dailyTargetMl: number
): WaterPeriodSummary {
  const safeDays = Math.max(1, periodDays);
  const byDay = new Map<string, { totalMl: number; count: number }>();

  for (const entry of entries) {
    const prev = byDay.get(entry.dayDate) ?? { totalMl: 0, count: 0 };
    byDay.set(entry.dayDate, {
      totalMl: prev.totalMl + entry.amountMl,
      count: prev.count + 1,
    });
  }

  const series: DailyWaterPoint[] = [];
  let sumAll = 0;
  let loggedDaysCount = 0;
  let goalReachedDaysCount = 0;

  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const dayDate = shiftDayDate(endDayDate, -i);
    const agg = byDay.get(dayDate) ?? { totalMl: 0, count: 0 };
    const pct =
      dailyTargetMl > 0
        ? Math.min(150, Math.round((agg.totalMl / dailyTargetMl) * 100))
        : 0;
    const goalReached = dailyTargetMl > 0 && agg.totalMl >= dailyTargetMl;

    if (agg.count > 0) loggedDaysCount += 1;
    if (goalReached) goalReachedDaysCount += 1;
    sumAll += agg.totalMl;

    series.push({
      dayDate,
      shortLabel: formatShortDateLabel(dayDate),
      totalMl: agg.totalMl,
      targetMl: dailyTargetMl,
      pct,
      entryCount: agg.count,
      goalReached,
    });
  }

  return {
    daysCount: safeDays,
    loggedDaysCount,
    goalReachedDaysCount,
    averageMlAllDays: Math.round(sumAll / safeDays),
    averageMlLoggedDays:
      loggedDaysCount > 0 ? Math.round(sumAll / loggedDaysCount) : null,
    series,
  };
}

export type WeightTrendStatus = 'empty' | 'single_point' | 'trend';

export interface WeightTrendSummary {
  status: WeightTrendStatus;
  count: number;
  latestKg: number | null;
  firstKg: number | null;
  deltaKg: number | null;
  minKg: number | null;
  maxKg: number | null;
  averageKg: number | null;
}

/**
 * Calcule les indicateurs pondéraux de façon honnête :
 * - 0 mesure : 'empty'
 * - 1 mesure : 'single_point' (deltaKg = null, pas de tendance fabriquée)
 * - >= 2 mesures : 'trend' (deltaKg = dernière - première de la période)
 */
export function computeWeightTrend(
  entriesAsc: Array<{ weightKg: number }>
): WeightTrendSummary {
  if (entriesAsc.length === 0) {
    return {
      status: 'empty',
      count: 0,
      latestKg: null,
      firstKg: null,
      deltaKg: null,
      minKg: null,
      maxKg: null,
      averageKg: null,
    };
  }

  const values = entriesAsc.map((e) => e.weightKg);
  const firstKg = values[0];
  const latestKg = values[values.length - 1];
  const minKg = Math.min(...values);
  const maxKg = Math.max(...values);
  const averageKg = round1(
    values.reduce((sum, v) => sum + v, 0) / values.length
  );

  if (entriesAsc.length === 1) {
    return {
      status: 'single_point',
      count: 1,
      latestKg: round1(latestKg),
      firstKg: round1(firstKg),
      deltaKg: null,
      minKg: round1(minKg),
      maxKg: round1(maxKg),
      averageKg,
    };
  }

  return {
    status: 'trend',
    count: entriesAsc.length,
    latestKg: round1(latestKg),
    firstKg: round1(firstKg),
    deltaKg: round1(latestKg - firstKg),
    minKg: round1(minKg),
    maxKg: round1(maxKg),
    averageKg,
  };
}
