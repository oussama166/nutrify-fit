'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Dumbbell,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import type { SerializedExercise } from '@/lib/services/workout-service';
import {
  EXERCISE_TYPE_LABELS,
  formatDurationSeconds,
  summarizeWorkoutEntries,
  type ExerciseTypeCode,
} from '@/lib/domain/workout';
import { cn } from '@/lib/cn';

interface DraftEntry {
  localId: string;
  exerciseId: string | null;
  exerciseName: string;
  exerciseType: ExerciseTypeCode;
  sets: string;
  reps: string;
  loadKg: string;
  durationMin: string;
  distanceKm: string;
  notes: string;
}

const CATEGORY_OPTIONS: Array<{ value: ExerciseTypeCode; label: string }> = [
  { value: 'STRENGTH', label: 'Musculation' },
  { value: 'CARDIO', label: 'Cardio' },
  { value: 'MOBILITY', label: 'Mobilité' },
  { value: 'OTHER', label: 'Autre' },
];

function createEmptyEntry(
  type: ExerciseTypeCode = 'STRENGTH',
  ex?: SerializedExercise
): DraftEntry {
  const effectiveType = ex?.type ?? type;
  return {
    localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    exerciseId: ex?.id ?? null,
    exerciseName: ex?.name ?? '',
    exerciseType: effectiveType,
    sets: effectiveType === 'STRENGTH' ? '3' : '',
    reps: effectiveType === 'STRENGTH' ? '10' : '',
    loadKg: effectiveType === 'STRENGTH' ? '' : '',
    durationMin:
      effectiveType === 'CARDIO'
        ? '20'
        : effectiveType === 'MOBILITY'
          ? '10'
          : '',
    distanceKm: effectiveType === 'CARDIO' ? '3' : '',
    notes: '',
  };
}

function parseOptionalInt(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) ? n : Number.NaN;
}

function parseOptionalFloat(raw: string): number | null {
  const t = raw.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function WorkoutBuilderClient({
  exercises,
  defaultDayDate,
}: {
  exercises: SerializedExercise[];
  defaultDayDate: string;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<ExerciseTypeCode>('STRENGTH');
  const [dayDate, setDayDate] = React.useState(defaultDayDate);
  const [durationMin, setDurationMin] = React.useState('45');
  const [notes, setNotes] = React.useState('');
  const [entries, setEntries] = React.useState<DraftEntry[]>(() => [
    createEmptyEntry('STRENGTH', exercises[0]),
  ]);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const liveMetrics = React.useMemo(() => {
    const parsed = entries.map((e) => {
      const durMin = parseOptionalFloat(e.durationMin);
      return {
        exerciseType: e.exerciseType,
        sets: parseOptionalInt(e.sets),
        reps: parseOptionalInt(e.reps),
        loadKg: parseOptionalFloat(e.loadKg),
        durationSec:
          durMin !== null && Number.isFinite(durMin) && durMin > 0
            ? Math.round(durMin * 60)
            : null,
        distanceKm: parseOptionalFloat(e.distanceKm),
      };
    });
    return summarizeWorkoutEntries(parsed);
  }, [entries]);

  const updateEntry = (
    localId: string,
    patch: Partial<Omit<DraftEntry, 'localId'>>
  ) => {
    setEntries((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item))
    );
  };

  const moveEntry = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= entries.length) return;
    setEntries((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeEntry = (localId: string) => {
    setEntries((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleAddFromLibrary = (ex: SerializedExercise) => {
    setEntries((prev) => [...prev, createEmptyEntry(ex.type, ex)]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (entries.length === 0) {
      setError('Ajoutez au moins un exercice à la séance.');
      return;
    }

    const durTotal = parseOptionalInt(durationMin);
    if (durTotal !== null && Number.isNaN(durTotal)) {
      setError('La durée globale doit être un entier en minutes.');
      return;
    }

    const serializedEntries = entries.map((e) => {
      const sets = parseOptionalInt(e.sets);
      const reps = parseOptionalInt(e.reps);
      const loadKg = parseOptionalFloat(e.loadKg);
      const dMin = parseOptionalFloat(e.durationMin);
      const durationSec =
        dMin !== null && Number.isFinite(dMin) && dMin > 0
          ? Math.round(dMin * 60)
          : null;
      const distanceKm = parseOptionalFloat(e.distanceKm);

      return {
        exerciseId: e.exerciseId,
        exerciseName: e.exerciseName.trim(),
        exerciseType: e.exerciseType,
        sets: Number.isNaN(sets) ? null : sets,
        reps: Number.isNaN(reps) ? null : reps,
        loadKg: Number.isNaN(loadKg) ? null : loadKg,
        durationSec,
        distanceKm: Number.isNaN(distanceKm) ? null : distanceKm,
        notes: e.notes.trim() || null,
      };
    });

    try {
      setSubmitting(true);
      const res = await fetch('/api/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          category,
          dayDate,
          durationMin: durTotal,
          notes: notes.trim() || null,
          entries: serializedEntries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const formMessages = data.details?.formErrors?.join(' ') ?? '';
        const entryError =
          data.details?.fieldErrors?.entries?.[0] ??
          data.error ??
          'Veuillez vérifier les champs de chaque exercice.';
        setError(formMessages || entryError);
        return;
      }

      addToast({
        title: 'Séance enregistrée',
        description: data.workout.title,
        variant: 'success',
      });
      router.push(`/workouts/${data.workout.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Link
            href="/workouts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retour aux entraînements</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Nouvelle séance d’entraînement
          </h1>
          <p className="text-sm text-muted mt-1">
            Champs adaptés automatiquement selon le type d’exercice (musculation, cardio, mobilité).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/workouts"
            className="inline-flex h-10 items-center rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low"
          >
            Annuler
          </Link>
          <Button
            type="submit"
            loading={submitting}
            data-testid="submit-workout-btn"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Enregistrer la séance</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          data-testid="workout-form-error"
          className="rounded-xl border border-danger/40 bg-danger-container px-4 py-3 text-sm font-semibold text-danger-on-container"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE PRINCIPALE (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Paramètres généraux */}
          <Card padding="lg" className="space-y-4">
            <CardHeader className="mb-0">
              <div>
                <CardTitle>Paramètres généraux</CardTitle>
                <CardDescription>
                  Titre, date, durée et catégorie principale
                </CardDescription>
              </div>
            </CardHeader>

            <Input
              label="Titre de la séance *"
              placeholder="Ex. Haut du Corps (Push) ou Footing 5 km"
              data-testid="workout-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Date de la séance *"
                type="date"
                data-testid="workout-date-input"
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value)}
                required
              />
              <Input
                label="Durée totale (minutes)"
                type="number"
                min={1}
                max={600}
                placeholder="Ex. 48"
                data-testid="workout-duration-input"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-body mb-2">
                Catégorie principale
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    className={cn(
                      'rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer',
                      category === opt.value
                        ? 'bg-primary text-on-primary shadow-subtle'
                        : 'bg-surface-low text-muted hover:text-body'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <Input
              label="Notes de séance (optionnel)"
              placeholder="Ex. Bonne énergie, temps de repos 90 s"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Card>

          {/* Programme de la séance */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-body">
                  Programme de la séance
                </h2>
                <Badge variant="neutral">{entries.length} exercice(s)</Badge>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setEntries((prev) => [...prev, createEmptyEntry(category)])
                }
                data-testid="add-empty-entry-btn"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ajouter un exercice</span>
              </Button>
            </div>

            {entries.map((entry, idx) => (
              <Card
                key={entry.localId}
                padding="md"
                data-testid={`workout-entry-card-${idx}`}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-container text-primary-on-container text-xs font-bold">
                      {idx + 1}
                    </span>
                    <Badge variant="neutral">
                      {EXERCISE_TYPE_LABELS[entry.exerciseType]}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Monter l'exercice"
                      disabled={idx === 0}
                      onClick={() => moveEntry(idx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Descendre l'exercice"
                      disabled={idx === entries.length - 1}
                      onClick={() => moveEntry(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-danger"
                      aria-label="Retirer cet exercice"
                      disabled={entries.length <= 1}
                      onClick={() => removeEntry(entry.localId)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {/* Sélection exercice ou saisie libre + type */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <Select
                      label="Depuis la bibliothèque"
                      value={entry.exerciseId ?? ''}
                      onChange={(e) => {
                        const picked = exercises.find(
                          (ex) => ex.id === e.target.value
                        );
                        if (picked) {
                          updateEntry(entry.localId, {
                            exerciseId: picked.id,
                            exerciseName: picked.name,
                            exerciseType: picked.type,
                          });
                        } else {
                          updateEntry(entry.localId, { exerciseId: null });
                        }
                      }}
                      options={[
                        { value: '', label: '— Saisie libre —' },
                        ...exercises.map((ex) => ({
                          value: ex.id,
                          label: `${ex.name} (${EXERCISE_TYPE_LABELS[ex.type]})`,
                        })),
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      label="Nom de l’exercice *"
                      placeholder="Ex. Développé couché"
                      value={entry.exerciseName}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          exerciseName: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      label="Type"
                      value={entry.exerciseType}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          exerciseType: e.target.value as ExerciseTypeCode,
                        })
                      }
                      options={CATEGORY_OPTIONS}
                    />
                  </div>
                </div>

                {/* CHAMPS CONDITIONNELS SELON LE TYPE D'EXERCICE */}
                {entry.exerciseType === 'STRENGTH' && (
                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-low p-3">
                    <Input
                      label="Séries *"
                      type="number"
                      min={1}
                      max={100}
                      value={entry.sets}
                      onChange={(e) =>
                        updateEntry(entry.localId, { sets: e.target.value })
                      }
                      required
                    />
                    <Input
                      label="Répétitions *"
                      type="number"
                      min={1}
                      max={1000}
                      value={entry.reps}
                      onChange={(e) =>
                        updateEntry(entry.localId, { reps: e.target.value })
                      }
                      required
                    />
                    <Input
                      label="Charge (kg)"
                      type="number"
                      step="0.5"
                      min={0}
                      max={1000}
                      placeholder="0 = PDC"
                      value={entry.loadKg}
                      onChange={(e) =>
                        updateEntry(entry.localId, { loadKg: e.target.value })
                      }
                    />
                  </div>
                )}

                {entry.exerciseType === 'CARDIO' && (
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-low p-3">
                    <Input
                      label="Durée (minutes)"
                      type="number"
                      step="any"
                      min={0.5}
                      max={1440}
                      placeholder="Ex. 30"
                      value={entry.durationMin}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          durationMin: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Distance (km)"
                      type="number"
                      step="any"
                      min={0.01}
                      max={500}
                      placeholder="Ex. 5.2"
                      value={entry.distanceKm}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          distanceKm: e.target.value,
                        })
                      }
                    />
                  </div>
                )}

                {entry.exerciseType === 'MOBILITY' && (
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-low p-3">
                    <Input
                      label="Durée (minutes)"
                      type="number"
                      step="0.5"
                      min={0.5}
                      max={240}
                      placeholder="Ex. 12"
                      value={entry.durationMin}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          durationMin: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Séries / cycles (opt.)"
                      type="number"
                      min={1}
                      max={50}
                      placeholder="Ex. 3"
                      value={entry.sets}
                      onChange={(e) =>
                        updateEntry(entry.localId, { sets: e.target.value })
                      }
                    />
                  </div>
                )}

                {entry.exerciseType === 'OTHER' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-surface-low p-3">
                    <Input
                      label="Séries"
                      type="number"
                      min={1}
                      value={entry.sets}
                      onChange={(e) =>
                        updateEntry(entry.localId, { sets: e.target.value })
                      }
                    />
                    <Input
                      label="Répétitions"
                      type="number"
                      min={1}
                      value={entry.reps}
                      onChange={(e) =>
                        updateEntry(entry.localId, { reps: e.target.value })
                      }
                    />
                    <Input
                      label="Durée (min)"
                      type="number"
                      step="0.5"
                      min={0.5}
                      value={entry.durationMin}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          durationMin: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Distance (km)"
                      type="number"
                      step="any"
                      min={0.01}
                      value={entry.distanceKm}
                      onChange={(e) =>
                        updateEntry(entry.localId, {
                          distanceKm: e.target.value,
                        })
                      }
                    />
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>

        {/* COLONNE DROITE (4 cols) : Aperçu temps réel & Exercices rapides */}
        <div className="lg:col-span-4 space-y-4">
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
                Aperçu en temps réel
              </h2>
              <Badge variant="primary" dot>
                Déterministe
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-low p-3">
                <span className="text-[11px] text-muted block">
                  Exercices / Séries
                </span>
                <span
                  data-testid="builder-preview-sets"
                  className="metric-numeral text-lg font-extrabold text-body"
                >
                  {liveMetrics.exerciseCount} ex. / {liveMetrics.totalSets} sér.
                </span>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <span className="text-[11px] text-muted block">
                  Tonnage prévu
                </span>
                <span
                  data-testid="builder-preview-volume"
                  className="metric-numeral text-lg font-extrabold text-primary"
                >
                  {liveMetrics.totalVolumeKg !== null
                    ? `${liveMetrics.totalVolumeKg.toLocaleString('fr-FR')} kg`
                    : '—'}
                </span>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <span className="text-[11px] text-muted block">Distance</span>
                <span
                  data-testid="builder-preview-distance"
                  className="metric-numeral text-lg font-extrabold text-secondary"
                >
                  {liveMetrics.totalDistanceKm !== null
                    ? `${liveMetrics.totalDistanceKm} km`
                    : '—'}
                </span>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <span className="text-[11px] text-muted block">Durée</span>
                <span className="metric-numeral text-lg font-extrabold text-body">
                  {durationMin
                    ? `${durationMin} min`
                    : liveMetrics.totalEntriesDurationSec > 0
                      ? formatDurationSeconds(
                          liveMetrics.totalEntriesDurationSec
                        )
                      : '—'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-surface-low/80 p-3 text-xs text-muted">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Aucune calorie brûlée n’est fabriquée : seules vos mesures réelles
                (durée, séries, tonnage, distance) sont enregistrées.
              </span>
            </div>
          </Card>

          {/* Ajout rapide depuis la bibliothèque d'exercices */}
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-body">
                Exercices de la bibliothèque
              </h2>
              <Link
                href="/workouts/exercises"
                className="text-xs font-bold text-primary hover:underline"
              >
                Gérer →
              </Link>
            </div>

            {exercises.length === 0 ? (
              <p className="text-xs text-muted">
                Aucun exercice enregistré pour l’instant.
              </p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {exercises.map((ex) => (
                  <li
                    key={ex.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-low px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-body truncate">
                        {ex.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        {EXERCISE_TYPE_LABELS[ex.type]}
                        {ex.muscleGroup ? ` • ${ex.muscleGroup}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      aria-label={`Ajouter ${ex.name} à la séance`}
                      onClick={() => handleAddFromLibrary(ex)}
                    >
                      <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </form>
  );
}
