import { describe, expect, it } from 'vitest';
import {
  buildWaterDailySeries,
  computeWeightTrend,
  kgToLb,
  lbToKg,
  mlToOz,
  ozToMl,
  toCanonicalWaterMl,
  toCanonicalWeightKg,
} from './biometrics';

describe('Biométrie, conversions & agrégations (Sprint 6)', () => {
  it('convertit proprement les unités d’eau (ml <-> fl oz) et de poids (kg <-> lb)', () => {
    expect(ozToMl(10)).toBe(296);
    expect(mlToOz(296)).toBe(10);
    expect(toCanonicalWaterMl(250, 'ML')).toBe(250);
    expect(toCanonicalWaterMl(16, 'OZ')).toBe(473);

    expect(lbToKg(165)).toBe(74.84);
    expect(kgToLb(74.84)).toBe(165);
    expect(toCanonicalWeightKg(74.2, 'KG')).toBe(74.2);
    expect(toCanonicalWeightKg(154.32, 'LB')).toBe(70);
  });

  it('regroupe les prises d’eau par journée sur une période continue', () => {
    const summary = buildWaterDailySeries(
      [
        { dayDate: '2026-11-27', amountMl: 1000 },
        { dayDate: '2026-11-27', amountMl: 1500 }, // 2 500 ml -> objectif atteint
        { dayDate: '2026-11-29', amountMl: 1200 }, // 1 200 ml
      ],
      '2026-11-29',
      7,
      2500
    );

    expect(summary.daysCount).toBe(7);
    expect(summary.series).toHaveLength(7);
    expect(summary.loggedDaysCount).toBe(2);
    expect(summary.goalReachedDaysCount).toBe(1);
    expect(summary.averageMlLoggedDays).toBe(1850); // (2500 + 1200) / 2
    expect(summary.series.find((d) => d.dayDate === '2026-11-28')?.totalMl).toBe(0);
    expect(summary.series.find((d) => d.dayDate === '2026-11-27')?.goalReached).toBe(
      true
    );
  });

  it('évite les tendances trompeuses sur 0 ou 1 pesée et calcule la variation exacte dès 2 pesées', () => {
    // 0 mesure
    const empty = computeWeightTrend([]);
    expect(empty.status).toBe('empty');
    expect(empty.latestKg).toBeNull();
    expect(empty.deltaKg).toBeNull();

    // 1 seule mesure -> pas de tendance inventée !
    const single = computeWeightTrend([{ weightKg: 74.2 }]);
    expect(single.status).toBe('single_point');
    expect(single.latestKg).toBe(74.2);
    expect(single.deltaKg).toBeNull();

    // Plusieurs mesures -> variation honnête
    const trend = computeWeightTrend([
      { weightKg: 77.0 },
      { weightKg: 75.5 },
      { weightKg: 74.2 },
    ]);
    expect(trend.status).toBe('trend');
    expect(trend.firstKg).toBe(77.0);
    expect(trend.latestKg).toBe(74.2);
    expect(trend.deltaKg).toBe(-2.8);
    expect(trend.minKg).toBe(74.2);
    expect(trend.maxKg).toBe(77.0);
  });
});
