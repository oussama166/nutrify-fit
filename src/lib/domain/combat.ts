export type CombatSessionTypeCode =
  | 'TECHNIQUE'
  | 'SAC'
  | 'PAOS'
  | 'SHADOW_BOXING'
  | 'SPARRING'
  | 'CONDITIONNEMENT';

export type CombatStatsPeriod = '7d' | '30d' | '90d' | 'all';

export const COMBAT_SESSION_TYPES: CombatSessionTypeCode[] = [
  'TECHNIQUE',
  'SAC',
  'PAOS',
  'SHADOW_BOXING',
  'SPARRING',
  'CONDITIONNEMENT',
];

export const COMBAT_SESSION_TYPE_LABELS: Record<CombatSessionTypeCode, string> = {
  TECHNIQUE: 'Technique',
  SAC: 'Sac',
  PAOS: 'Paos',
  SHADOW_BOXING: 'Shadow boxing',
  SPARRING: 'Sparring',
  CONDITIONNEMENT: 'Conditionnement',
};

export interface CombatTimerPreset {
  id: string;
  label: string;
  subtitle: string;
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
}

export const COMBAT_TIMER_PRESETS: CombatTimerPreset[] = [
  {
    id: 'boxe-pro',
    label: 'Boxe — Standard',
    subtitle: '8 rounds · 3 min effort · 1 min repos',
    roundCount: 8,
    roundDurationSec: 180,
    restDurationSec: 60,
  },
  {
    id: 'muay-thai',
    label: 'Muay Thaï / Kickboxing',
    subtitle: '5 rounds · 3 min effort · 1 min repos',
    roundCount: 5,
    roundDurationSec: 180,
    restDurationSec: 60,
  },
  {
    id: 'amateur-2m',
    label: 'Format 2 min',
    subtitle: '6 rounds · 2 min effort · 1 min repos',
    roundCount: 6,
    roundDurationSec: 120,
    restDurationSec: 60,
  },
  {
    id: 'tabata-sac',
    label: 'Tabata Sac',
    subtitle: '8 cycles · 20 s effort · 10 s repos',
    roundCount: 8,
    roundDurationSec: 20,
    restDurationSec: 10,
  },
];

export function slugifyDisciplineName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'discipline'
  );
}

export function getRpeLabel(rpe: number): string {
  if (rpe <= 2) return 'Très léger';
  if (rpe <= 4) return 'Facile';
  if (rpe <= 6) return 'Modéré';
  if (rpe <= 8) return 'Soutenu';
  if (rpe === 9) return 'Très difficile';
  return 'Effort maximal';
}

export function formatSecondsClock(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationHuman(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  if (safe < 60) return `${safe} s`;
  const totalMin = Math.round(safe / 60);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} h`;
  return `${hours} h ${String(mins).padStart(2, '0')} min`;
}

export interface CombatSessionDurationMetrics {
  workDurationSec: number;
  totalRestDurationSec: number;
  totalDurationSec: number;
}

/**
 * Calcule les durées réelles d'une séance de combat (aucune calorie brûlée inventée).
 * Par convention, il y a (roundCount - 1) pauses entre les rounds.
 */
export function computeCombatSessionMetrics(input: {
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
}): CombatSessionDurationMetrics {
  const rounds = Math.max(1, Math.floor(input.roundCount));
  const roundSec = Math.max(1, Math.floor(input.roundDurationSec));
  const restSec = Math.max(0, Math.floor(input.restDurationSec));

  const workDurationSec = rounds * roundSec;
  const totalRestDurationSec = Math.max(0, rounds - 1) * restSec;
  const totalDurationSec = workDurationSec + totalRestDurationSec;

  return {
    workDurationSec,
    totalRestDurationSec,
    totalDurationSec,
  };
}

export interface CombatSessionStatInput {
  disciplineId: string;
  disciplineName: string;
  sessionType: CombatSessionTypeCode;
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
  perceivedIntensity: number;
}

export interface CombatDisciplineBreakdown {
  disciplineId: string;
  disciplineName: string;
  sessionCount: number;
  totalRounds: number;
  totalWorkSec: number;
  totalDurationSec: number;
  avgRpe: number | null;
  percentage: number;
}

export interface CombatTypeBreakdown {
  sessionType: CombatSessionTypeCode;
  label: string;
  sessionCount: number;
  totalRounds: number;
  totalWorkSec: number;
}

export interface CombatAggregatedStats {
  totalSessions: number;
  totalRounds: number;
  totalWorkSec: number;
  totalRestSec: number;
  totalDurationSec: number;
  avgRpe: number | null;
  byDiscipline: CombatDisciplineBreakdown[];
  bySessionType: CombatTypeBreakdown[];
}

export function aggregateCombatStats(
  sessions: CombatSessionStatInput[]
): CombatAggregatedStats {
  if (sessions.length === 0) {
    return {
      totalSessions: 0,
      totalRounds: 0,
      totalWorkSec: 0,
      totalRestSec: 0,
      totalDurationSec: 0,
      avgRpe: null,
      byDiscipline: [],
      bySessionType: [],
    };
  }

  let totalRounds = 0;
  let totalWorkSec = 0;
  let totalRestSec = 0;
  let totalDurationSec = 0;
  let sumRpe = 0;

  const disciplineMap = new Map<
    string,
    {
      disciplineId: string;
      disciplineName: string;
      sessionCount: number;
      totalRounds: number;
      totalWorkSec: number;
      totalDurationSec: number;
      sumRpe: number;
    }
  >();

  const typeMap = new Map<
    CombatSessionTypeCode,
    {
      sessionType: CombatSessionTypeCode;
      sessionCount: number;
      totalRounds: number;
      totalWorkSec: number;
    }
  >();

  for (const s of sessions) {
    const metrics = computeCombatSessionMetrics(s);
    totalRounds += s.roundCount;
    totalWorkSec += metrics.workDurationSec;
    totalRestSec += metrics.totalRestDurationSec;
    totalDurationSec += metrics.totalDurationSec;
    sumRpe += s.perceivedIntensity;

    const existingDisc = disciplineMap.get(s.disciplineId);
    if (existingDisc) {
      existingDisc.sessionCount += 1;
      existingDisc.totalRounds += s.roundCount;
      existingDisc.totalWorkSec += metrics.workDurationSec;
      existingDisc.totalDurationSec += metrics.totalDurationSec;
      existingDisc.sumRpe += s.perceivedIntensity;
    } else {
      disciplineMap.set(s.disciplineId, {
        disciplineId: s.disciplineId,
        disciplineName: s.disciplineName,
        sessionCount: 1,
        totalRounds: s.roundCount,
        totalWorkSec: metrics.workDurationSec,
        totalDurationSec: metrics.totalDurationSec,
        sumRpe: s.perceivedIntensity,
      });
    }

    const existingType = typeMap.get(s.sessionType);
    if (existingType) {
      existingType.sessionCount += 1;
      existingType.totalRounds += s.roundCount;
      existingType.totalWorkSec += metrics.workDurationSec;
    } else {
      typeMap.set(s.sessionType, {
        sessionType: s.sessionType,
        sessionCount: 1,
        totalRounds: s.roundCount,
        totalWorkSec: metrics.workDurationSec,
      });
    }
  }

  const totalSessions = sessions.length;
  const avgRpe = Math.round((sumRpe / totalSessions) * 10) / 10;

  const byDiscipline: CombatDisciplineBreakdown[] = Array.from(
    disciplineMap.values()
  )
    .map((d) => ({
      disciplineId: d.disciplineId,
      disciplineName: d.disciplineName,
      sessionCount: d.sessionCount,
      totalRounds: d.totalRounds,
      totalWorkSec: d.totalWorkSec,
      totalDurationSec: d.totalDurationSec,
      avgRpe: Math.round((d.sumRpe / d.sessionCount) * 10) / 10,
      percentage: Math.round((d.sessionCount / totalSessions) * 100),
    }))
    .sort((a, b) => b.sessionCount - a.sessionCount || b.totalRounds - a.totalRounds);

  const bySessionType: CombatTypeBreakdown[] = Array.from(typeMap.values())
    .map((t) => ({
      sessionType: t.sessionType,
      label: COMBAT_SESSION_TYPE_LABELS[t.sessionType],
      sessionCount: t.sessionCount,
      totalRounds: t.totalRounds,
      totalWorkSec: t.totalWorkSec,
    }))
    .sort((a, b) => b.sessionCount - a.sessionCount || b.totalRounds - a.totalRounds);

  return {
    totalSessions,
    totalRounds,
    totalWorkSec,
    totalRestSec,
    totalDurationSec,
    avgRpe,
    byDiscipline,
    bySessionType,
  };
}

// =============================================================================
// MACHINE À ÉTATS PURE DU MINUTEUR ROUNDS / REPOS (SANS DÉRIVE `Date.now()`)
// =============================================================================

export type CombatTimerPhase = 'idle' | 'round' | 'rest' | 'finished';

export interface CombatTimerConfig {
  roundCount: number;
  roundDurationSec: number;
  restDurationSec: number;
}

export interface CombatTimerState {
  phase: CombatTimerPhase;
  currentRound: number;
  isRunning: boolean;
  phaseDurationMs: number;
  remainingMs: number;
  phaseEndsAtMs: number | null;
  completedRounds: number;
}

export function createInitialTimerState(
  config: CombatTimerConfig
): CombatTimerState {
  const durationMs = Math.max(1, config.roundDurationSec) * 1000;
  return {
    phase: 'idle',
    currentRound: 1,
    isRunning: false,
    phaseDurationMs: durationMs,
    remainingMs: durationMs,
    phaseEndsAtMs: null,
    completedRounds: 0,
  };
}

export function startOrResumeTimer(
  state: CombatTimerState,
  config: CombatTimerConfig,
  nowMs: number
): CombatTimerState {
  if (state.phase === 'finished') {
    const fresh = createInitialTimerState(config);
    return {
      ...fresh,
      phase: 'round',
      isRunning: true,
      phaseEndsAtMs: nowMs + fresh.phaseDurationMs,
    };
  }

  if (state.phase === 'idle') {
    const durationMs = Math.max(1, config.roundDurationSec) * 1000;
    return {
      ...state,
      phase: 'round',
      currentRound: 1,
      isRunning: true,
      phaseDurationMs: durationMs,
      remainingMs: durationMs,
      phaseEndsAtMs: nowMs + durationMs,
    };
  }

  if (state.isRunning) return state;

  return {
    ...state,
    isRunning: true,
    phaseEndsAtMs: nowMs + Math.max(0, state.remainingMs),
  };
}

export function pauseTimer(
  state: CombatTimerState,
  nowMs: number
): CombatTimerState {
  if (!state.isRunning || state.phaseEndsAtMs === null) return state;
  const remainingMs = Math.max(0, state.phaseEndsAtMs - nowMs);
  return {
    ...state,
    isRunning: false,
    remainingMs,
    phaseEndsAtMs: null,
  };
}

export function resetCurrentPhase(
  state: CombatTimerState,
  config: CombatTimerConfig,
  nowMs: number
): CombatTimerState {
  if (state.phase === 'idle' || state.phase === 'finished') {
    return createInitialTimerState(config);
  }
  const durationMs =
    state.phase === 'rest'
      ? Math.max(0, config.restDurationSec) * 1000
      : Math.max(1, config.roundDurationSec) * 1000;

  return {
    ...state,
    phaseDurationMs: durationMs,
    remainingMs: durationMs,
    phaseEndsAtMs: state.isRunning ? nowMs + durationMs : null,
  };
}

/**
 * Passe à la phase suivante (round -> repos -> round suivant -> finished).
 * Utilisée aussi bien à l'expiration d'une phase qu'au clic sur « Passer (+1) ».
 */
export function advanceTimerPhase(
  state: CombatTimerState,
  config: CombatTimerConfig,
  nowMs: number,
  keepRunning = state.isRunning
): CombatTimerState {
  const totalRounds = Math.max(1, config.roundCount);
  const roundMs = Math.max(1, config.roundDurationSec) * 1000;
  const restMs = Math.max(0, config.restDurationSec) * 1000;

  if (state.phase === 'idle') {
    return startOrResumeTimer(state, config, nowMs);
  }

  if (state.phase === 'finished') {
    return state;
  }

  if (state.phase === 'round') {
    const nextCompleted = Math.min(totalRounds, Math.max(state.completedRounds, state.currentRound));

    // Dernier round terminé -> séance finie
    if (state.currentRound >= totalRounds) {
      return {
        phase: 'finished',
        currentRound: totalRounds,
        isRunning: false,
        phaseDurationMs: 0,
        remainingMs: 0,
        phaseEndsAtMs: null,
        completedRounds: totalRounds,
      };
    }

    // Repos > 0 -> phase repos
    if (restMs > 0) {
      return {
        phase: 'rest',
        currentRound: state.currentRound,
        isRunning: keepRunning,
        phaseDurationMs: restMs,
        remainingMs: restMs,
        phaseEndsAtMs: keepRunning ? nowMs + restMs : null,
        completedRounds: nextCompleted,
      };
    }

    // Repos = 0 -> directement au round suivant
    return {
      phase: 'round',
      currentRound: state.currentRound + 1,
      isRunning: keepRunning,
      phaseDurationMs: roundMs,
      remainingMs: roundMs,
      phaseEndsAtMs: keepRunning ? nowMs + roundMs : null,
      completedRounds: nextCompleted,
    };
  }

  // Phase 'rest' -> round suivant
  const nextRound = Math.min(totalRounds, state.currentRound + 1);
  return {
    phase: 'round',
    currentRound: nextRound,
    isRunning: keepRunning,
    phaseDurationMs: roundMs,
    remainingMs: roundMs,
    phaseEndsAtMs: keepRunning ? nowMs + roundMs : null,
    completedRounds: state.completedRounds,
  };
}

/**
 * Calcule l'état actualisé à l'instant `nowMs` en gérant les transitions
 * même si l'onglet a été mis en veille quelques secondes.
 */
export function tickTimerState(
  state: CombatTimerState,
  config: CombatTimerConfig,
  nowMs: number
): { state: CombatTimerState; phaseChanged: boolean } {
  if (!state.isRunning || state.phaseEndsAtMs === null) {
    return { state, phaseChanged: false };
  }

  const remaining = state.phaseEndsAtMs - nowMs;
  if (remaining > 0) {
    return {
      state: { ...state, remainingMs: remaining },
      phaseChanged: false,
    };
  }

  // Transition exacte à l'horodatage de fin de phase
  const next = advanceTimerPhase(state, config, nowMs, true);
  return { state: next, phaseChanged: true };
}
