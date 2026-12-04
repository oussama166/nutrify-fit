import { describe, expect, it } from 'vitest';
import {
  advanceTimerPhase,
  aggregateCombatStats,
  computeCombatSessionMetrics,
  createInitialTimerState,
  formatDurationHuman,
  formatSecondsClock,
  getRpeLabel,
  pauseTimer,
  resetCurrentPhase,
  slugifyDisciplineName,
  startOrResumeTimer,
  tickTimerState,
  type CombatTimerConfig,
} from './combat';

describe('Sprint 11 — Domaine Sports de combat (durées, agrégations, minuteur)', () => {
  it('calcule correctement temps d’effort, pauses (N-1) et durée totale', () => {
    expect(
      computeCombatSessionMetrics({
        roundCount: 5,
        roundDurationSec: 180,
        restDurationSec: 60,
      })
    ).toEqual({
      workDurationSec: 900,
      totalRestDurationSec: 240,
      totalDurationSec: 1140,
    });

    // 1 seul round => aucune pause entre rounds
    expect(
      computeCombatSessionMetrics({
        roundCount: 1,
        roundDurationSec: 120,
        restDurationSec: 60,
      })
    ).toEqual({
      workDurationSec: 120,
      totalRestDurationSec: 0,
      totalDurationSec: 120,
    });

    // Repos = 0 => durée totale = durée d'effort
    expect(
      computeCombatSessionMetrics({
        roundCount: 4,
        roundDurationSec: 60,
        restDurationSec: 0,
      })
    ).toEqual({
      workDurationSec: 240,
      totalRestDurationSec: 0,
      totalDurationSec: 240,
    });
  });

  it('normalise les slugs, libellés RPE et durées lisibles', () => {
    expect(slugifyDisciplineName('Muay Thaï')).toBe('muay-thai');
    expect(slugifyDisciplineName('  Boxe Anglaise  ')).toBe('boxe-anglaise');
    expect(getRpeLabel(2)).toBe('Très léger');
    expect(getRpeLabel(6)).toBe('Modéré');
    expect(getRpeLabel(8)).toBe('Soutenu');
    expect(getRpeLabel(10)).toBe('Effort maximal');
    expect(formatSecondsClock(185)).toBe('03:05');
    expect(formatDurationHuman(45)).toBe('45 s');
    expect(formatDurationHuman(900)).toBe('15 min');
    expect(formatDurationHuman(4500)).toBe('1 h 15 min');
  });

  it('agrège proprement 0 séance puis plusieurs disciplines et types', () => {
    const empty = aggregateCombatStats([]);
    expect(empty).toEqual({
      totalSessions: 0,
      totalRounds: 0,
      totalWorkSec: 0,
      totalRestSec: 0,
      totalDurationSec: 0,
      avgRpe: null,
      byDiscipline: [],
      bySessionType: [],
    });

    const stats = aggregateCombatStats([
      {
        disciplineId: 'disc-boxe',
        disciplineName: 'Boxe anglaise',
        sessionType: 'SAC',
        roundCount: 6,
        roundDurationSec: 180,
        restDurationSec: 60,
        perceivedIntensity: 8,
      },
      {
        disciplineId: 'disc-boxe',
        disciplineName: 'Boxe anglaise',
        sessionType: 'SPARRING',
        roundCount: 4,
        roundDurationSec: 180,
        restDurationSec: 60,
        perceivedIntensity: 9,
      },
      {
        disciplineId: 'disc-mt',
        disciplineName: 'Muay Thaï',
        sessionType: 'PAOS',
        roundCount: 5,
        roundDurationSec: 180,
        restDurationSec: 60,
        perceivedIntensity: 7,
      },
    ]);

    expect(stats.totalSessions).toBe(3);
    expect(stats.totalRounds).toBe(15);
    expect(stats.totalWorkSec).toBe(15 * 180);
    expect(stats.totalRestSec).toBe((5 + 3 + 4) * 60);
    expect(stats.totalDurationSec).toBe(15 * 180 + 12 * 60);
    expect(stats.avgRpe).toBe(8);

    expect(stats.byDiscipline).toHaveLength(2);
    expect(stats.byDiscipline[0]).toMatchObject({
      disciplineId: 'disc-boxe',
      sessionCount: 2,
      totalRounds: 10,
      avgRpe: 8.5,
      percentage: 67,
    });
    expect(stats.byDiscipline[1]).toMatchObject({
      disciplineId: 'disc-mt',
      sessionCount: 1,
      totalRounds: 5,
      avgRpe: 7,
      percentage: 33,
    });
    expect(stats.bySessionType.map((t) => t.sessionType)).toEqual([
      'SAC',
      'PAOS',
      'SPARRING',
    ]);
  });

  it('pilote le minuteur rounds/repos (démarrer, pause, reprise, transitions auto, reset, fin)', () => {
    const config: CombatTimerConfig = {
      roundCount: 2,
      roundDurationSec: 10,
      restDurationSec: 5,
    };

    const t0 = 1_000_000;
    let state = createInitialTimerState(config);
    expect(state.phase).toBe('idle');
    expect(state.remainingMs).toBe(10_000);

    // Démarrage -> Round 1
    state = startOrResumeTimer(state, config, t0);
    expect(state.phase).toBe('round');
    expect(state.currentRound).toBe(1);
    expect(state.isRunning).toBe(true);
    expect(state.phaseEndsAtMs).toBe(t0 + 10_000);

    // Pause après 4 s -> reste 6 s
    state = pauseTimer(state, t0 + 4_000);
    expect(state.isRunning).toBe(false);
    expect(state.remainingMs).toBe(6_000);

    // Reprise à t0 + 9 s -> fin prévue à t0 + 15 s
    state = startOrResumeTimer(state, config, t0 + 9_000);
    expect(state.isRunning).toBe(true);
    expect(state.phaseEndsAtMs).toBe(t0 + 15_000);

    // Tick avant fin de phase
    const midTick = tickTimerState(state, config, t0 + 12_000);
    expect(midTick.phaseChanged).toBe(false);
    expect(midTick.state.remainingMs).toBe(3_000);

    // Expiration Round 1 -> bascule automatique en phase Repos
    const toRest = tickTimerState(midTick.state, config, t0 + 15_000);
    expect(toRest.phaseChanged).toBe(true);
    expect(toRest.state.phase).toBe('rest');
    expect(toRest.state.currentRound).toBe(1);
    expect(toRest.state.completedRounds).toBe(1);
    expect(toRest.state.remainingMs).toBe(5_000);

    // Réinitialiser la phase courante (Repos) remet 5 s pleines
    const resetRest = resetCurrentPhase(toRest.state, config, t0 + 17_000);
    expect(resetRest.phase).toBe('rest');
    expect(resetRest.remainingMs).toBe(5_000);
    expect(resetRest.phaseEndsAtMs).toBe(t0 + 22_000);

    // Expiration Repos -> Round 2
    const toRound2 = tickTimerState(resetRest, config, t0 + 22_000);
    expect(toRound2.phaseChanged).toBe(true);
    expect(toRound2.state.phase).toBe('round');
    expect(toRound2.state.currentRound).toBe(2);
    expect(toRound2.state.remainingMs).toBe(10_000);

    // Expiration Round 2 (dernier round) -> Séance terminée
    const finished = tickTimerState(toRound2.state, config, t0 + 32_000);
    expect(finished.phaseChanged).toBe(true);
    expect(finished.state.phase).toBe('finished');
    expect(finished.state.isRunning).toBe(false);
    expect(finished.state.completedRounds).toBe(2);
  });

  it('saute directement au round suivant quand restDurationSec vaut 0', () => {
    const config: CombatTimerConfig = {
      roundCount: 2,
      roundDurationSec: 30,
      restDurationSec: 0,
    };
    const started = startOrResumeTimer(createInitialTimerState(config), config, 1000);
    const next = advanceTimerPhase(started, config, 31_000, true);
    expect(next.phase).toBe('round');
    expect(next.currentRound).toBe(2);
    expect(next.completedRounds).toBe(1);
  });
});
