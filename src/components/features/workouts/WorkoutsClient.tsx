'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Dumbbell,
  Flame,
  Plus,
  Route,
  Swords,
  Trash2,
  Weight,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Progress,
  useToast,
} from '@/components/ui';
import type {
  SerializedWorkout,
  WorkoutsOverview,
} from '@/lib/services/workout-service';
import {
  EXERCISE_TYPE_LABELS,
  formatDurationSeconds,
  type ExerciseTypeCode,
} from '@/lib/domain/workout';
import { cn } from '@/lib/cn';

const FILTER_OPTIONS: Array<{ value: ExerciseTypeCode | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'STRENGTH', label: 'Musculation' },
  { value: 'CARDIO', label: 'Cardio' },
  { value: 'MOBILITY', label: 'Mobilité' },
  { value: 'OTHER', label: 'Autre' },
];

export function WorkoutsClient({
  initialOverview,
}: {
  initialOverview: WorkoutsOverview;
}) {
  const { addToast } = useToast();
  const [overview, setOverview] =
    React.useState<WorkoutsOverview>(initialOverview);
  const [categoryFilter, setCategoryFilter] = React.useState<
    ExerciseTypeCode | 'ALL'
  >('ALL');

  const filteredWorkouts = React.useMemo(() => {
    if (categoryFilter === 'ALL') return overview.workouts;
    return overview.workouts.filter((w) => w.category === categoryFilter);
  }, [overview.workouts, categoryFilter]);

  const handleDeleteWorkout = async (workout: SerializedWorkout) => {
    const res = await fetch(`/api/workouts/${workout.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        description: 'Cette séance n’a pas pu être supprimée.',
        variant: 'error',
      });
      return;
    }

    setOverview((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== workout.id),
    }));
    addToast({
      title: 'Séance supprimée',
      description: workout.title,
      variant: 'info',
    });
  };

  const weeklyPct =
    overview.weeklyTarget > 0
      ? Math.min(
          100,
          Math.round((overview.weeklyCompleted / overview.weeklyTarget) * 100)
        )
      : 0;

  const latestWorkout = filteredWorkouts[0] ?? null;

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Entraînements &amp; Séances
          </h1>
          <p className="text-sm text-muted mt-1">
            Suivez vos séances, séries, charges, durées et distances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/combat"
            data-testid="open-combat-tracker-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Swords className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Sports de combat</span>
          </Link>
          <Link
            href="/workouts/exercises"
            data-testid="open-exercises-library-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Exercices</span>
          </Link>
          <Link
            href="/workouts/new"
            data-testid="new-workout-link"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary shadow-subtle hover:bg-primary-hover transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nouvelle séance</span>
          </Link>
        </div>
      </div>

      {/* 4 cartes KPI activité */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Régularité 7 j
            </span>
            <Flame className="h-4 w-4 text-tertiary-accent" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-1">
            <span className="metric-numeral text-2xl font-extrabold text-body">
              {overview.weeklyCompleted}
            </span>
            <span className="text-xs text-muted">
              / {overview.weeklyTarget} sem.
            </span>
          </div>
          <Progress
            value={overview.weeklyCompleted}
            max={overview.weeklyTarget || 1}
            label="Objectif hebdomadaire séances"
            variant="primary"
            size="sm"
          />
          <p className="text-[11px] text-primary font-medium">{weeklyPct}% de la cible</p>
        </Card>

        <Card padding="md" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Séances (30 j)
            </span>
            <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {overview.monthlyCompleted}
          </span>
          <p className="text-[11px] text-muted">
            {overview.workouts.length} séance(s) au total
          </p>
        </Card>

        <Card padding="md" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Durée cumulée (30 j)
            </span>
            <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {overview.monthlyDurationMin} min
          </span>
          <p className="text-[11px] text-muted">Durées enregistrées</p>
        </Card>

        <Card padding="md" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Tonnage (30 j)
            </span>
            <Weight className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {overview.monthlyVolumeKg.toLocaleString('fr-FR')} kg
          </span>
          <p className="text-[11px] text-muted">Séries × reps × charge</p>
        </Card>
      </div>

      {/* Filtres catégorie */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setCategoryFilter(opt.value)}
            className={cn(
              'rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              categoryFilter === opt.value
                ? 'bg-primary text-on-primary shadow-subtle'
                : 'bg-surface-card border border-line text-muted hover:text-body'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Contenu principal */}
      {filteredWorkouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-6 w-6" />}
          title="Aucune séance dans cette catégorie"
          description="Créez votre première séance d'entraînement avec des exercices de musculation, cardio ou mobilité."
          action={
            <Link
              href="/workouts/new"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Créer une séance</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Séance mise en avant (la plus récente) */}
          {latestWorkout && (
            <Card padding="lg" data-testid={`featured-workout-${latestWorkout.id}`}>
              <CardHeader>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">Dernière séance</Badge>
                    <Badge variant="neutral">
                      {EXERCISE_TYPE_LABELS[latestWorkout.category]}
                    </Badge>
                    <span className="text-xs text-muted">
                      {latestWorkout.dayDate}
                    </span>
                  </div>
                  <CardTitle className="text-xl">
                    {latestWorkout.title}
                  </CardTitle>
                  {latestWorkout.notes && (
                    <CardDescription>{latestWorkout.notes}</CardDescription>
                  )}
                </div>

                <Link
                  href={`/workouts/${latestWorkout.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-low px-3.5 py-2 text-xs font-bold text-primary hover:bg-surface-high transition-colors shrink-0"
                >
                  <span>Voir les détails</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardHeader>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div className="rounded-xl bg-surface-low p-3">
                  <span className="text-[11px] text-muted block">Durée</span>
                  <span className="metric-numeral text-base font-extrabold text-body">
                    {latestWorkout.durationMin !== null
                      ? `${latestWorkout.durationMin} min`
                      : latestWorkout.summary.totalEntriesDurationSec > 0
                        ? formatDurationSeconds(
                            latestWorkout.summary.totalEntriesDurationSec
                          )
                        : '—'}
                  </span>
                </div>
                <div className="rounded-xl bg-surface-low p-3">
                  <span className="text-[11px] text-muted block">Exercices</span>
                  <span className="metric-numeral text-base font-extrabold text-body">
                    {latestWorkout.summary.exerciseCount}
                  </span>
                </div>
                <div className="rounded-xl bg-surface-low p-3">
                  <span className="text-[11px] text-muted block">
                    {latestWorkout.summary.totalVolumeKg !== null
                      ? 'Volume déplacé'
                      : 'Distance'}
                  </span>
                  <span className="metric-numeral text-base font-extrabold text-primary">
                    {latestWorkout.summary.totalVolumeKg !== null
                      ? `${latestWorkout.summary.totalVolumeKg.toLocaleString('fr-FR')} kg`
                      : latestWorkout.summary.totalDistanceKm !== null
                        ? `${latestWorkout.summary.totalDistanceKm} km`
                        : '—'}
                  </span>
                </div>
                <div className="rounded-xl bg-surface-low p-3">
                  <span className="text-[11px] text-muted block">
                    {latestWorkout.summary.totalSets > 0 ? 'Séries' : 'Allure'}
                  </span>
                  <span className="metric-numeral text-base font-extrabold text-body">
                    {latestWorkout.summary.totalSets > 0
                      ? `${latestWorkout.summary.totalSets} séries`
                      : latestWorkout.summary.paceMinPerKm ?? '—'}
                  </span>
                </div>
              </div>

              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {latestWorkout.entries.map((entry, idx) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-low px-3.5 py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary-on-container font-bold text-[11px]">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-body truncate">
                        {entry.exerciseNameSnapshot}
                      </span>
                    </span>
                    <span className="metric-numeral shrink-0 font-semibold text-muted">
                      {entry.sets && entry.reps
                        ? `${entry.sets}×${entry.reps}${entry.loadKg ? ` @ ${entry.loadKg} kg` : ' (PDC)'}`
                        : entry.distanceKm
                          ? `${entry.distanceKm} km${entry.durationSec ? ` • ${formatDurationSeconds(entry.durationSec)}` : ''}`
                          : entry.durationSec
                            ? formatDurationSeconds(entry.durationSec)
                            : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Historique complet */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-body">
              Historique des séances ({filteredWorkouts.length})
            </h2>
            <div className="space-y-2.5" data-testid="workouts-history-list">
              {filteredWorkouts.map((workout) => (
                <Card
                  key={workout.id}
                  padding="sm"
                  data-testid={`workout-row-${workout.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-line-strong transition-colors"
                >
                  <Link
                    href={`/workouts/${workout.id}`}
                    className="flex items-center gap-3.5 min-w-0 flex-1"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
                      {workout.category === 'CARDIO' ? (
                        <Route className="h-5 w-5 text-secondary" aria-hidden="true" />
                      ) : workout.category === 'MOBILITY' ? (
                        <Activity className="h-5 w-5 text-tertiary" aria-hidden="true" />
                      ) : (
                        <Dumbbell className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-body truncate">
                          {workout.title}
                        </span>
                        <Badge variant="neutral">
                          {EXERCISE_TYPE_LABELS[workout.category]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted mt-0.5">
                        {workout.dayDate} • {workout.summary.exerciseCount} exercice(s)
                        {workout.summary.totalSets > 0 &&
                          ` • ${workout.summary.totalSets} séries`}
                        {workout.summary.totalVolumeKg !== null &&
                          ` • ${workout.summary.totalVolumeKg.toLocaleString('fr-FR')} kg`}
                        {workout.summary.totalDistanceKm !== null &&
                          ` • ${workout.summary.totalDistanceKm} km`}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {workout.durationMin !== null && (
                      <span className="metric-numeral rounded-full bg-surface-low px-3 py-1 text-xs font-bold text-body">
                        {workout.durationMin} min
                      </span>
                    )}
                    <Link
                      href={`/workouts/${workout.id}`}
                      className="inline-flex h-8 items-center rounded-full border border-line px-3 text-xs font-semibold text-body hover:bg-surface-low transition-colors"
                    >
                      Détails
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-danger"
                      aria-label={`Supprimer la séance ${workout.title}`}
                      onClick={() => handleDeleteWorkout(workout)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
