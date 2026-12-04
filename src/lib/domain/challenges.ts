import { shiftDayDate } from './date';

export type ChallengeStatusCode =
  | 'DRAFT'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'ABANDONED';

export type ChallengeMetricTypeCode =
  | 'WATER_DAYS'
  | 'WORKOUT_SESSIONS'
  | 'COMBAT_SESSIONS'
  | 'MEAL_DAYS'
  | 'MANUAL_COUNT';

export type JourneyStatusCode =
  | 'DRAFT'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'ABANDONED';

export type JourneyStepStatusCode =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'SKIPPED';

export const CHALLENGE_STATUSES: ChallengeStatusCode[] = [
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'ABANDONED',
];

export const CHALLENGE_STATUS_LABELS: Record<ChallengeStatusCode, string> = {
  DRAFT: 'Brouillon',
  ACTIVE: 'En cours',
  PAUSED: 'En pause',
  COMPLETED: 'Terminé',
  ABANDONED: 'Abandonné',
};

export const CHALLENGE_METRIC_TYPES: ChallengeMetricTypeCode[] = [
  'WATER_DAYS',
  'WORKOUT_SESSIONS',
  'COMBAT_SESSIONS',
  'MEAL_DAYS',
  'MANUAL_COUNT',
];

export const CHALLENGE_METRIC_LABELS: Record<ChallengeMetricTypeCode, string> = {
  WATER_DAYS: 'Hydratation (jours validés)',
  WORKOUT_SESSIONS: 'Séances d’entraînement',
  COMBAT_SESSIONS: 'Séances sports de combat',
  MEAL_DAYS: 'Régularité du journal repas',
  MANUAL_COUNT: 'Compteur personnalisé',
};

export const CHALLENGE_METRIC_DEFAULT_UNITS: Record<
  ChallengeMetricTypeCode,
  string
> = {
  WATER_DAYS: 'jours',
  WORKOUT_SESSIONS: 'séances',
  COMBAT_SESSIONS: 'séances',
  MEAL_DAYS: 'jours',
  MANUAL_COUNT: 'validations',
};

export const CHALLENGE_METRIC_SOURCE_LINKS: Record<
  ChallengeMetricTypeCode,
  { href: string; label: string } | null
> = {
  WATER_DAYS: { href: '/water', label: 'Enregistrer mon hydratation' },
  WORKOUT_SESSIONS: { href: '/workouts/new', label: 'Créer une séance' },
  COMBAT_SESSIONS: { href: '/combat/new', label: 'Créer une séance combat' },
  MEAL_DAYS: { href: '/meals', label: 'Ouvrir le journal repas' },
  MANUAL_COUNT: null,
};

export const JOURNEY_STATUSES: JourneyStatusCode[] = [
  'DRAFT',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'ABANDONED',
];

export const JOURNEY_STATUS_LABELS: Record<JourneyStatusCode, string> = {
  DRAFT: 'Brouillon',
  ACTIVE: 'En cours',
  PAUSED: 'En pause',
  COMPLETED: 'Terminé',
  ABANDONED: 'Abandonné',
};

export const JOURNEY_STEP_STATUSES: JourneyStepStatusCode[] = [
  'TODO',
  'IN_PROGRESS',
  'COMPLETED',
  'SKIPPED',
];

export const JOURNEY_STEP_STATUS_LABELS: Record<JourneyStepStatusCode, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  SKIPPED: 'Ignorée',
};

/**
 * Bornes de modération raisonnables :
 * aucune durée extrême ni seuil hydrique/sportif dangereux.
 */
export const CHALLENGE_BOUNDS = {
  minDurationDays: 1,
  maxDurationDays: 90,
  minWaterDailyMl: 500,
  maxWaterDailyMl: 4500,
  defaultWaterDailyMl: 2000,
  targetBoundsByMetric: {
    WATER_DAYS: { min: 1, max: 90 },
    MEAL_DAYS: { min: 1, max: 90 },
    WORKOUT_SESSIONS: { min: 1, max: 90 },
    COMBAT_SESSIONS: { min: 1, max: 90 },
    MANUAL_COUNT: { min: 1, max: 500 },
  } as Record<ChallengeMetricTypeCode, { min: number; max: number }>,
};

export function parseDayDateUtcMs(dayDate: string): number {
  const [y, m, d] = dayDate.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/**
 * Nombre de jours inclusifs entre startDate et endDate (ex. 2026-12-01 -> 2026-12-07 = 7 jours).
 * Retourne <= 0 si endDate < startDate.
 */
export function computeChallengeDurationDays(
  startDate: string,
  endDate: string
): number {
  const diffMs = parseDayDateUtcMs(endDate) - parseDayDateUtcMs(startDate);
  return Math.floor(diffMs / 86_400_000) + 1;
}

export function enumerateDayRange(startDate: string, endDate: string): string[] {
  const total = computeChallengeDurationDays(startDate, endDate);
  if (total <= 0) return [];
  const safeCount = Math.min(total, CHALLENGE_BOUNDS.maxDurationDays);
  const days: string[] = [];
  for (let i = 0; i < safeCount; i++) {
    days.push(shiftDayDate(startDate, i));
  }
  return days;
}

export function validateChallengeBounds(input: {
  metricType: ChallengeMetricTypeCode;
  targetValue: number;
  dailyThreshold?: number | null;
  startDate: string;
  endDate: string;
}): string | null {
  const durationDays = computeChallengeDurationDays(
    input.startDate,
    input.endDate
  );

  if (durationDays < CHALLENGE_BOUNDS.minDurationDays) {
    return 'La date de fin doit être égale ou postérieure à la date de début.';
  }
  if (durationDays > CHALLENGE_BOUNDS.maxDurationDays) {
    return `La durée d’un challenge est limitée à ${CHALLENGE_BOUNDS.maxDurationDays} jours pour rester réaliste.`;
  }

  const targetBounds = CHALLENGE_BOUNDS.targetBoundsByMetric[input.metricType];
  if (
    !Number.isFinite(input.targetValue) ||
    input.targetValue < targetBounds.min ||
    input.targetValue > targetBounds.max
  ) {
    return `La cible doit être comprise entre ${targetBounds.min} et ${targetBounds.max}.`;
  }

  // Pour les défis basés sur un nombre de jours, la cible ne peut pas dépasser la durée du défi
  if (
    (input.metricType === 'WATER_DAYS' || input.metricType === 'MEAL_DAYS') &&
    input.targetValue > durationDays
  ) {
    return `La cible (${input.targetValue} jours) ne peut pas dépasser la durée du challenge (${durationDays} jours).`;
  }

  if (input.metricType === 'WATER_DAYS' && input.dailyThreshold != null) {
    if (
      input.dailyThreshold < CHALLENGE_BOUNDS.minWaterDailyMl ||
      input.dailyThreshold > CHALLENGE_BOUNDS.maxWaterDailyMl
    ) {
      return `Le seuil quotidien d’hydratation doit être compris entre ${CHALLENGE_BOUNDS.minWaterDailyMl} ml et ${CHALLENGE_BOUNDS.maxWaterDailyMl} ml.`;
    }
  }

  return null;
}

export const ALLOWED_CHALLENGE_STATUS_TRANSITIONS: Record<
  ChallengeStatusCode,
  ChallengeStatusCode[]
> = {
  DRAFT: ['ACTIVE', 'ABANDONED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'ABANDONED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'ABANDONED'],
  COMPLETED: ['ACTIVE'],
  ABANDONED: ['ACTIVE', 'DRAFT'],
};

export function canTransitionChallengeStatus(
  from: ChallengeStatusCode,
  to: ChallengeStatusCode
): boolean {
  if (from === to) return true;
  return ALLOWED_CHALLENGE_STATUS_TRANSITIONS[from].includes(to);
}

export interface ChallengeProgressSummary {
  currentValue: number;
  targetValue: number;
  remainingValue: number;
  percentage: number;
  daysTotal: number;
  daysElapsed: number;
  daysRemaining: number;
  isTargetReached: boolean;
}

export function computeChallengeProgress(input: {
  currentValue: number;
  targetValue: number;
  startDate: string;
  endDate: string;
  todayDayDate: string;
}): ChallengeProgressSummary {
  const safeTarget = Math.max(0.01, input.targetValue);
  const safeCurrent = Math.max(0, Math.round(input.currentValue * 100) / 100);
  const rawPct = (safeCurrent / safeTarget) * 100;
  const percentage = Math.min(100, Math.max(0, Math.round(rawPct)));
  const remainingValue = Math.max(
    0,
    Math.round((safeTarget - safeCurrent) * 100) / 100
  );

  const daysTotal = Math.max(
    1,
    computeChallengeDurationDays(input.startDate, input.endDate)
  );

  const rawElapsed = computeChallengeDurationDays(
    input.startDate,
    input.todayDayDate
  );
  const daysElapsed = Math.min(daysTotal, Math.max(0, rawElapsed));

  const rawRemaining =
    computeChallengeDurationDays(input.todayDayDate, input.endDate) - 1;
  const daysRemaining = Math.max(0, rawRemaining);

  return {
    currentValue: safeCurrent,
    targetValue: input.targetValue,
    remainingValue,
    percentage,
    daysTotal,
    daysElapsed,
    daysRemaining,
    isTargetReached: safeCurrent >= input.targetValue,
  };
}

export interface JourneyProgressSummary {
  totalSteps: number;
  actionableSteps: number;
  completedSteps: number;
  inProgressSteps: number;
  todoSteps: number;
  skippedSteps: number;
  percentage: number;
  allDone: boolean;
}

export function computeJourneyProgress(
  steps: Array<{ status: JourneyStepStatusCode }>
): JourneyProgressSummary {
  const totalSteps = steps.length;
  let completedSteps = 0;
  let inProgressSteps = 0;
  let todoSteps = 0;
  let skippedSteps = 0;

  for (const step of steps) {
    if (step.status === 'COMPLETED') completedSteps += 1;
    else if (step.status === 'IN_PROGRESS') inProgressSteps += 1;
    else if (step.status === 'SKIPPED') skippedSteps += 1;
    else todoSteps += 1;
  }

  const actionableSteps = totalSteps - skippedSteps;
  const percentage =
    actionableSteps > 0
      ? Math.min(100, Math.round((completedSteps / actionableSteps) * 100))
      : 0;

  const allDone =
    actionableSteps > 0 && completedSteps === actionableSteps;

  return {
    totalSteps,
    actionableSteps,
    completedSteps,
    inProgressSteps,
    todoSteps,
    skippedSteps,
    percentage,
    allDone,
  };
}

export function resolveJourneyStatusAfterStepChange(
  currentStatus: JourneyStatusCode,
  progress: JourneyProgressSummary,
  now: Date
): { status: JourneyStatusCode; completedAt: Date | null } {
  if (currentStatus === 'ABANDONED') {
    return { status: 'ABANDONED', completedAt: null };
  }

  if (progress.allDone) {
    return { status: 'COMPLETED', completedAt: now };
  }

  if (currentStatus === 'COMPLETED') {
    return { status: 'ACTIVE', completedAt: null };
  }

  if (
    currentStatus === 'DRAFT' &&
    (progress.completedSteps > 0 || progress.inProgressSteps > 0)
  ) {
    return { status: 'ACTIVE', completedAt: null };
  }

  return { status: currentStatus, completedAt: null };
}

export interface ChallengeTemplate {
  id: string;
  title: string;
  description: string;
  metricType: ChallengeMetricTypeCode;
  targetValue: number;
  dailyThreshold?: number;
  unit: string;
  durationDays: number;
}

export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    id: 'water-7d',
    title: 'Hydratation régulière 7 jours',
    description:
      'Atteindre au moins 2 000 ml d’eau par jour sur une semaine.',
    metricType: 'WATER_DAYS',
    targetValue: 7,
    dailyThreshold: 2000,
    unit: 'jours',
    durationDays: 7,
  },
  {
    id: 'meals-7d',
    title: 'Journal repas 7 jours',
    description: 'Enregistrer ses repas chaque jour pendant 7 jours.',
    metricType: 'MEAL_DAYS',
    targetValue: 7,
    unit: 'jours',
    durationDays: 7,
  },
  {
    id: 'workouts-14d',
    title: '4 séances en 14 jours',
    description: 'Maintenir un rythme régulier de 2 séances par semaine.',
    metricType: 'WORKOUT_SESSIONS',
    targetValue: 4,
    unit: 'séances',
    durationDays: 14,
  },
  {
    id: 'combat-14d',
    title: '3 séances combat en 14 jours',
    description:
      'Enchaîner trois entraînements de boxe, kickboxing ou Muay Thaï.',
    metricType: 'COMBAT_SESSIONS',
    targetValue: 3,
    unit: 'séances',
    durationDays: 14,
  },
];

export interface JourneyTemplate {
  id: string;
  title: string;
  description: string;
  category: string;
  steps: Array<{ title: string; description: string }>;
}

export const JOURNEY_TEMPLATES: JourneyTemplate[] = [
  {
    id: 'nutrition-foundations',
    title: 'Fondations de l’équilibre nutritionnel',
    description:
      'Quatre étapes progressives pour structurer vos repas et vos repères quotidiens.',
    category: 'Nutrition',
    steps: [
      {
        title: 'Régularité du journal',
        description:
          'Noter ses repas pendant 5 jours sans chercher la perfection.',
      },
      {
        title: 'Repères protéines & assiette',
        description:
          'Identifier trois sources de protéines simples à intégrer chaque jour.',
      },
      {
        title: 'Hydratation de base',
        description:
          'Caler sa cible quotidienne d’eau autour des entraînements et repas.',
      },
      {
        title: 'Bilan de fin de parcours',
        description:
          'Ajuster ses objectifs sur la page Objectifs & Cibles selon son ressenti.',
      },
    ],
  },
  {
    id: 'hydration-14d',
    title: 'Régularité hydratation 14 jours',
    description:
      'Installer une routine hydrique simple sans surcharge.',
    category: 'Hydratation',
    steps: [
      {
        title: 'Définir sa cible réaliste',
        description: 'Vérifier sa cible journalière en ml dans les objectifs.',
      },
      {
        title: 'Semaine 1 : repères matin et midi',
        description: 'Enregistrer ses prises d’eau pendant 7 jours.',
      },
      {
        title: 'Semaine 2 : consolidation',
        description:
          'Maintenir le rythme pendant 7 jours supplémentaires et ajuster si besoin.',
      },
    ],
  },
  {
    id: 'boxing-basics-4w',
    title: 'Bases boxe sur 4 semaines',
    description:
      'Construire une base propre entre technique, shadow boxing et travail au sac.',
    category: 'Sports de combat',
    steps: [
      {
        title: 'Semaine 1 : garde et déplacements',
        description:
          'Deux séances axées shadow boxing (4 rounds de 2 min).',
      },
      {
        title: 'Semaine 2 : jab-cross et rythme',
        description:
          'Enregistrer une séance technique et une séance au sac.',
      },
      {
        title: 'Semaine 3 : défense et contre',
        description:
          'Travailler esquives rotatives et sorties d’axe sur 5 rounds.',
      },
      {
        title: 'Semaine 4 : séance complète 6 rounds',
        description:
          'Valider un format 6 × 3 min avec 1 min de repos au minuteur.',
      },
    ],
  },
];

export function formatShortDateFr(dayDate: string): string {
  const [y, m, d] = dayDate.split('-').map(Number);
  if (!y || !m || !d) return dayDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}
