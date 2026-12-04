import { describe, expect, it } from 'vitest';
import {
  canTransitionChallengeStatus,
  computeChallengeDurationDays,
  computeChallengeProgress,
  computeJourneyProgress,
  resolveJourneyStatusAfterStepChange,
  validateChallengeBounds,
} from './challenges';

describe('Sprint 12 — Domaine Challenges & Parcours de progression', () => {
  it('valide les durées (endDate >= startDate, <= 90 j) et les bornes de modération', () => {
    expect(computeChallengeDurationDays('2026-12-01', '2026-12-07')).toBe(7);
    expect(computeChallengeDurationDays('2026-12-07', '2026-12-07')).toBe(1);
    expect(computeChallengeDurationDays('2026-12-08', '2026-12-07')).toBe(0);

    // Date de fin antérieure -> rejeté
    expect(
      validateChallengeBounds({
        metricType: 'WATER_DAYS',
        targetValue: 5,
        dailyThreshold: 2000,
        startDate: '2026-12-10',
        endDate: '2026-12-05',
      })
    ).toMatch(/date de fin/i);

    // Durée > 90 jours -> rejeté
    expect(
      validateChallengeBounds({
        metricType: 'MANUAL_COUNT',
        targetValue: 30,
        startDate: '2026-01-01',
        endDate: '2026-06-01',
      })
    ).toMatch(/90 jours/i);

    // Cible en jours > durée du défi -> rejeté
    expect(
      validateChallengeBounds({
        metricType: 'WATER_DAYS',
        targetValue: 10,
        dailyThreshold: 2000,
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      })
    ).toMatch(/dépasser la durée/i);

    // Seuil hydrique extrême -> rejeté
    expect(
      validateChallengeBounds({
        metricType: 'WATER_DAYS',
        targetValue: 7,
        dailyThreshold: 8000,
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      })
    ).toMatch(/seuil quotidien/i);

    // Configuration raisonnable -> valide
    expect(
      validateChallengeBounds({
        metricType: 'WATER_DAYS',
        targetValue: 7,
        dailyThreshold: 2200,
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      })
    ).toBeNull();
  });

  it('calcule la progression d’un challenge bornée entre 0 et 100 %', () => {
    const partial = computeChallengeProgress({
      currentValue: 3,
      targetValue: 7,
      startDate: '2026-12-01',
      endDate: '2026-12-07',
      todayDayDate: '2026-12-04',
    });
    expect(partial).toEqual({
      currentValue: 3,
      targetValue: 7,
      remainingValue: 4,
      percentage: 43,
      daysTotal: 7,
      daysElapsed: 4,
      daysRemaining: 3,
      isTargetReached: false,
    });

    // Dépassement borné à 100 %
    const exceeded = computeChallengeProgress({
      currentValue: 12,
      targetValue: 5,
      startDate: '2026-12-01',
      endDate: '2026-12-07',
      todayDayDate: '2026-12-09',
    });
    expect(exceeded.percentage).toBe(100);
    expect(exceeded.remainingValue).toBe(0);
    expect(exceeded.isTargetReached).toBe(true);
    expect(exceeded.daysRemaining).toBe(0);
  });

  it('applique les transitions de statut autorisées pour les challenges', () => {
    expect(canTransitionChallengeStatus('DRAFT', 'ACTIVE')).toBe(true);
    expect(canTransitionChallengeStatus('DRAFT', 'COMPLETED')).toBe(false);
    expect(canTransitionChallengeStatus('ACTIVE', 'PAUSED')).toBe(true);
    expect(canTransitionChallengeStatus('PAUSED', 'ACTIVE')).toBe(true);
    expect(canTransitionChallengeStatus('ACTIVE', 'COMPLETED')).toBe(true);
    expect(canTransitionChallengeStatus('COMPLETED', 'ACTIVE')).toBe(true);
    expect(canTransitionChallengeStatus('ABANDONED', 'ACTIVE')).toBe(true);
  });

  it('calcule la progression des étapes de parcours et résout la complétion automatique', () => {
    const now = new Date('2026-12-04T12:00:00Z');

    const mid = computeJourneyProgress([
      { status: 'COMPLETED' },
      { status: 'IN_PROGRESS' },
      { status: 'TODO' },
      { status: 'SKIPPED' },
    ]);
    expect(mid).toEqual({
      totalSteps: 4,
      actionableSteps: 3,
      completedSteps: 1,
      inProgressSteps: 1,
      todoSteps: 1,
      skippedSteps: 1,
      percentage: 33,
      allDone: false,
    });

    const allDone = computeJourneyProgress([
      { status: 'COMPLETED' },
      { status: 'COMPLETED' },
      { status: 'SKIPPED' },
    ]);
    expect(allDone.percentage).toBe(100);
    expect(allDone.allDone).toBe(true);

    // Passe automatiquement à COMPLETED avec date
    const completedStatus = resolveJourneyStatusAfterStepChange(
      'ACTIVE',
      allDone,
      now
    );
    expect(completedStatus).toEqual({ status: 'COMPLETED', completedAt: now });

    // Si une étape est rouverte, le parcours redevient ACTIVE et completedAt repasse à null
    const reopenedStatus = resolveJourneyStatusAfterStepChange(
      'COMPLETED',
      mid,
      now
    );
    expect(reopenedStatus).toEqual({ status: 'ACTIVE', completedAt: null });
  });
});
