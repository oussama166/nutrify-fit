/**
 * Logique métier déterministe des entraînements et exercices (Sprint 5).
 * Règle produit stricte : aucune calorie brûlée n'est inventée.
 */

export type ExerciseTypeCode = 'STRENGTH' | 'CARDIO' | 'MOBILITY' | 'OTHER';

export const EXERCISE_TYPE_LABELS: Record<ExerciseTypeCode, string> = {
  STRENGTH: 'Musculation',
  CARDIO: 'Cardio',
  MOBILITY: 'Mobilité',
  OTHER: 'Autre',
};

export interface WorkoutEntryMetrics {
  exerciseType: ExerciseTypeCode;
  sets?: number | null;
  reps?: number | null;
  loadKg?: number | null;
  durationSec?: number | null;
  distanceKm?: number | null;
  notes?: string | null;
}

export interface WorkoutComputedSummary {
  exerciseCount: number;
  totalSets: number;
  totalReps: number;
  totalVolumeKg: number | null;
  totalEntriesDurationSec: number;
  totalDistanceKm: number | null;
  paceMinPerKm: string | null;
}

export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Valide les champs conditionnels d'une entrée d'exercice selon son type.
 * Retourne un tableau de messages d'erreur (vide si valide).
 */
export function validateWorkoutEntryByType(entry: WorkoutEntryMetrics): string[] {
  const errors: string[] = [];

  if (entry.sets !== null && entry.sets !== undefined) {
    if (!Number.isInteger(entry.sets) || entry.sets < 1 || entry.sets > 100) {
      errors.push('Le nombre de séries doit être un entier entre 1 et 100.');
    }
  }
  if (entry.reps !== null && entry.reps !== undefined) {
    if (!Number.isInteger(entry.reps) || entry.reps < 1 || entry.reps > 1000) {
      errors.push('Le nombre de répétitions doit être un entier entre 1 et 1 000.');
    }
  }
  if (entry.loadKg !== null && entry.loadKg !== undefined) {
    if (!Number.isFinite(entry.loadKg) || entry.loadKg < 0 || entry.loadKg > 1000) {
      errors.push('La charge (kg) doit être comprise entre 0 et 1 000 kg.');
    }
  }
  if (entry.durationSec !== null && entry.durationSec !== undefined) {
    if (
      !Number.isInteger(entry.durationSec) ||
      entry.durationSec < 1 ||
      entry.durationSec > 86_400
    ) {
      errors.push('La durée (secondes) doit être un entier entre 1 et 86 400 s.');
    }
  }
  if (entry.distanceKm !== null && entry.distanceKm !== undefined) {
    if (
      !Number.isFinite(entry.distanceKm) ||
      entry.distanceKm <= 0 ||
      entry.distanceKm > 500
    ) {
      errors.push('La distance (km) doit être comprise entre 0,01 et 500 km.');
    }
  }

  switch (entry.exerciseType) {
    case 'STRENGTH': {
      if (!entry.sets || !entry.reps) {
        errors.push(
          'Un exercice de musculation requiert au moins le nombre de séries et de répétitions (charge facultative pour poids du corps).'
        );
      }
      break;
    }
    case 'CARDIO': {
      const hasDuration = typeof entry.durationSec === 'number' && entry.durationSec > 0;
      const hasDistance = typeof entry.distanceKm === 'number' && entry.distanceKm > 0;
      if (!hasDuration && !hasDistance) {
        errors.push(
          'Un exercice cardio requiert au moins une durée ou une distance.'
        );
      }
      break;
    }
    case 'MOBILITY': {
      const hasDuration = typeof entry.durationSec === 'number' && entry.durationSec > 0;
      const hasSets = typeof entry.sets === 'number' && entry.sets > 0;
      if (!hasDuration && !hasSets) {
        errors.push(
          'Un exercice de mobilité requiert au moins une durée ou un nombre de séries.'
        );
      }
      break;
    }
    case 'OTHER': {
      const hasAnyMetric =
        Boolean(entry.sets) ||
        Boolean(entry.reps) ||
        Boolean(entry.durationSec) ||
        Boolean(entry.distanceKm) ||
        Boolean(entry.notes?.trim());
      if (!hasAnyMetric) {
        errors.push(
          'Renseignez au moins une mesure (séries, durée, distance) ou une note pour cet exercice.'
        );
      }
      break;
    }
  }

  return errors;
}

/**
 * Calcule le tonnage (kg) d'une entrée de musculation chargée : sets * reps * loadKg.
 * Retourne null si l'exercice est au poids du corps sans charge externe (loadKg null ou 0).
 */
export function computeEntryVolumeKg(entry: WorkoutEntryMetrics): number | null {
  if (
    typeof entry.sets === 'number' &&
    entry.sets > 0 &&
    typeof entry.reps === 'number' &&
    entry.reps > 0 &&
    typeof entry.loadKg === 'number' &&
    entry.loadKg > 0
  ) {
    return round1(entry.sets * entry.reps * entry.loadKg);
  }
  return null;
}

export function formatPaceMinPerKm(
  durationSec: number,
  distanceKm: number
): string | null {
  if (
    !Number.isFinite(durationSec) ||
    !Number.isFinite(distanceKm) ||
    durationSec <= 0 ||
    distanceKm <= 0
  ) {
    return null;
  }
  const secPerKm = Math.round(durationSec / distanceKm);
  const mins = Math.floor(secPerKm / 60);
  const secs = secPerKm % 60;
  return `${mins}'${String(secs).padStart(2, '0')}/km`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 min';
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} s`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} s`;
}

/**
 * Agrège de façon déterministe le volume, les séries, les répétitions,
 * la durée des entrées et la distance d'une séance.
 */
export function summarizeWorkoutEntries(
  entries: WorkoutEntryMetrics[]
): WorkoutComputedSummary {
  let totalSets = 0;
  let totalReps = 0;
  let volumeSum = 0;
  let hasWeightedVolume = false;
  let totalEntriesDurationSec = 0;
  let distanceSum = 0;
  let hasDistance = false;
  let cardioDurationWithDistanceSec = 0;
  let cardioDistanceWithDurationKm = 0;

  for (const entry of entries) {
    if (typeof entry.sets === 'number' && entry.sets > 0) {
      totalSets += entry.sets;
      if (typeof entry.reps === 'number' && entry.reps > 0) {
        totalReps += entry.sets * entry.reps;
      }
    }

    const vol = computeEntryVolumeKg(entry);
    if (vol !== null) {
      volumeSum += vol;
      hasWeightedVolume = true;
    }

    if (typeof entry.durationSec === 'number' && entry.durationSec > 0) {
      totalEntriesDurationSec += entry.durationSec;
    }

    if (typeof entry.distanceKm === 'number' && entry.distanceKm > 0) {
      distanceSum += entry.distanceKm;
      hasDistance = true;
      if (typeof entry.durationSec === 'number' && entry.durationSec > 0) {
        cardioDurationWithDistanceSec += entry.durationSec;
        cardioDistanceWithDurationKm += entry.distanceKm;
      }
    }
  }

  return {
    exerciseCount: entries.length,
    totalSets,
    totalReps,
    totalVolumeKg: hasWeightedVolume ? round1(volumeSum) : null,
    totalEntriesDurationSec,
    totalDistanceKm: hasDistance ? round2(distanceSum) : null,
    paceMinPerKm:
      cardioDistanceWithDurationKm > 0 && cardioDurationWithDistanceSec > 0
        ? formatPaceMinPerKm(
            cardioDurationWithDistanceSec,
            cardioDistanceWithDurationKm
          )
        : null,
  };
}
