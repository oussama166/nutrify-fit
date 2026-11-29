import { describe, expect, it } from 'vitest';
import {
  computeEntryVolumeKg,
  formatDurationSeconds,
  formatPaceMinPerKm,
  summarizeWorkoutEntries,
  validateWorkoutEntryByType,
} from './workout';

describe('Logique métier entraînements & exercices (Sprint 5)', () => {
  it('valide les champs conditionnels selon le type d’exercice', () => {
    // STRENGTH valide (chargé et poids du corps)
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'STRENGTH',
        sets: 4,
        reps: 10,
        loadKg: 60,
      })
    ).toEqual([]);
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'STRENGTH',
        sets: 3,
        reps: 12,
        loadKg: 0,
      })
    ).toEqual([]);

    // STRENGTH invalide sans séries ou répétitions
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'STRENGTH',
        sets: null,
        reps: 10,
      }).length
    ).toBeGreaterThan(0);

    // CARDIO valide avec durée ou distance
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'CARDIO',
        durationSec: 1800,
        distanceKm: 6,
      })
    ).toEqual([]);
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'CARDIO',
        durationSec: 1200,
      })
    ).toEqual([]);

    // CARDIO invalide sans durée ni distance
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'CARDIO',
      }).length
    ).toBeGreaterThan(0);

    // MOBILITY valide avec durée ou séries
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'MOBILITY',
        durationSec: 600,
      })
    ).toEqual([]);
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'MOBILITY',
      }).length
    ).toBeGreaterThan(0);

    // OTHER valide avec note ou mesure, invalide si complètement vide
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'OTHER',
        notes: 'Gainage libre 10 min',
      })
    ).toEqual([]);
    expect(
      validateWorkoutEntryByType({
        exerciseType: 'OTHER',
      }).length
    ).toBeGreaterThan(0);
  });

  it('calcule exactement le tonnage, les séries, la distance et l’allure sans inventer de calories', () => {
    expect(
      computeEntryVolumeKg({
        exerciseType: 'STRENGTH',
        sets: 4,
        reps: 8,
        loadKg: 80,
      })
    ).toBe(2560);

    // Poids du corps (loadKg = 0 ou null) -> null (pas de faux tonnage)
    expect(
      computeEntryVolumeKg({
        exerciseType: 'STRENGTH',
        sets: 3,
        reps: 12,
        loadKg: 0,
      })
    ).toBeNull();

    const summary = summarizeWorkoutEntries([
      { exerciseType: 'STRENGTH', sets: 4, reps: 10, loadKg: 60 }, // 2400 kg
      { exerciseType: 'STRENGTH', sets: 3, reps: 12, loadKg: 0 }, // PDC
      { exerciseType: 'CARDIO', durationSec: 1800, distanceKm: 6 }, // 5'00/km
    ]);

    expect(summary.exerciseCount).toBe(3);
    expect(summary.totalSets).toBe(7);
    expect(summary.totalReps).toBe(76);
    expect(summary.totalVolumeKg).toBe(2400);
    expect(summary.totalEntriesDurationSec).toBe(1800);
    expect(summary.totalDistanceKm).toBe(6);
    expect(summary.paceMinPerKm).toBe("5'00/km");
  });

  it('formate proprement les durées et allures', () => {
    expect(formatDurationSeconds(45)).toBe('45 s');
    expect(formatDurationSeconds(1800)).toBe('30 min');
    expect(formatDurationSeconds(1845)).toBe('30 min 45 s');
    expect(formatPaceMinPerKm(1615, 5)).toBe("5'23/km");
    expect(formatPaceMinPerKm(0, 5)).toBeNull();
  });
});
