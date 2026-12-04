import { describe, expect, it } from 'vitest';
import { buildCoachingDiagnostic } from './diagnostic';

describe('Sprint 14 — Moteur déterministe de diagnostic nutritionnel & plan sportif', () => {
  it('calcule BMR, TDEE (Mifflin-St Jeor), macros, fibres, hydratation et répartition par repas', () => {
    const diag = buildCoachingDiagnostic({
      biologicalSex: 'MALE',
      ageYears: 30,
      heightCm: 180,
      currentWeightKg: 82,
      targetWeightKg: 76,
      activityLevel: 'MODERATE',
      primaryGoal: 'CUT',
      experienceLevel: 'INTERMEDIATE',
      trainingPreference: 'COMBAT',
      equipmentAccess: 'COMBAT_CLUB',
      weeklySessions: 4,
      sessionDurationMin: 45,
      dietaryNotes: 'Sans lactose',
      physicalConstraints: 'Genoux sensibles',
    });

    // BMR Homme : 10*82 + 6.25*180 - 5*30 + 5 = 1800 kcal
    expect(diag.bmrKcal).toBe(1800);
    // TDEE Modéré : 1800 * 1.55 = 2790 kcal
    expect(diag.tdeeKcal).toBe(2790);
    // Déficit plafonné à 400 kcal -> 2390 kcal
    expect(diag.dailyCaloriesTarget).toBe(2390);
    expect(diag.calorieDeltaFromTdee).toBe(-400);
    expect(diag.proteinTargetG).toBeGreaterThanOrEqual(140);
    expect(diag.fatTargetG).toBeGreaterThanOrEqual(55);
    expect(diag.carbsTargetG).toBeGreaterThanOrEqual(100);
    expect(diag.dailyWaterTargetMl).toBeGreaterThanOrEqual(3000);

    // 4 prises totalisant 100 %
    expect(diag.mealDistribution).toHaveLength(4);
    expect(
      diag.mealDistribution.reduce((sum, s) => sum + s.sharePct, 0)
    ).toBe(100);

    // Projection de poids et adaptations genoux
    expect(diag.weightProjection?.deltaKg).toBe(-6);
    expect(diag.weightProjection?.estimatedWeeks).toBe(15);
    expect(diag.workoutPlan.sessions).toHaveLength(4);
    expect(diag.workoutPlan.constraintAdaptations.length).toBeGreaterThan(0);
    expect(
      diag.coachingNotes.some((n) => n.includes('Sans lactose'))
    ).toBe(true);
  });

  it('respecte le plancher de sécurité calorique (>= 1400 kcal) et signale un poids cible IMC < 18,5', () => {
    const diag = buildCoachingDiagnostic({
      biologicalSex: 'FEMALE',
      ageYears: 24,
      heightCm: 162,
      currentWeightKg: 52,
      targetWeightKg: 45,
      activityLevel: 'SEDENTARY',
      primaryGoal: 'CUT',
      experienceLevel: 'BEGINNER',
      trainingPreference: 'STRENGTH',
      equipmentAccess: 'BODYWEIGHT',
      weeklySessions: 3,
      sessionDurationMin: 30,
    });

    expect(diag.dailyCaloriesTarget).toBeGreaterThanOrEqual(1400);
    expect(diag.weightProjection?.cautionNote).toMatch(/18,5/);
    expect(diag.workoutPlan.sessions).toHaveLength(3);
  });

  it('prend en charge le sexe biologique non précisé avec une constante neutre transparente', () => {
    const diag = buildCoachingDiagnostic({
      biologicalSex: 'UNSPECIFIED',
      ageYears: 28,
      heightCm: 175,
      currentWeightKg: 70,
      targetWeightKg: null,
      activityLevel: 'LIGHT',
      primaryGoal: 'BULK',
      experienceLevel: 'ADVANCED',
      trainingPreference: 'HYBRID',
      equipmentAccess: 'GYM',
      weeklySessions: 5,
      sessionDurationMin: 60,
    });

    expect(diag.calorieDeltaFromTdee).toBeGreaterThan(0);
    expect(diag.weightProjection).toBeNull();
    expect(diag.workoutPlan.sessions).toHaveLength(5);
    expect(
      diag.coachingNotes.some((n) => n.includes('constante neutre'))
    ).toBe(true);
  });
});
