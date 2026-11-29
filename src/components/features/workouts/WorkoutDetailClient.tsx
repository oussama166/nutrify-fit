'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  Route,
  Save,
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
  Input,
  useToast,
} from '@/components/ui';
import type { SerializedWorkout } from '@/lib/services/workout-service';
import {
  EXERCISE_TYPE_LABELS,
  formatDurationSeconds,
} from '@/lib/domain/workout';

export function WorkoutDetailClient({
  initialWorkout,
}: {
  initialWorkout: SerializedWorkout;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [workout, setWorkout] =
    React.useState<SerializedWorkout>(initialWorkout);
  const [notes, setNotes] = React.useState(initialWorkout.notes ?? '');
  const [savingNotes, setSavingNotes] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const handleSaveNotes = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSavingNotes(true);
      const res = await fetch(`/api/workouts/${workout.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notes.trim() || null }),
      });
      if (!res.ok) {
        addToast({
          title: 'Erreur',
          description: 'Impossible de sauvegarder les notes.',
          variant: 'error',
        });
        return;
      }
      const data = await res.json();
      setWorkout(data.workout);
      addToast({ title: 'Notes mises à jour', variant: 'success' });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      const res = await fetch(`/api/workouts/${workout.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        addToast({
          title: 'Suppression impossible',
          variant: 'error',
        });
        return;
      }
      addToast({
        title: 'Séance supprimée',
        description: workout.title,
        variant: 'info',
      });
      router.push('/workouts');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  const { summary } = workout;

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/workouts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retour aux entraînements</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="primary">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Enregistrée
            </Badge>
            <Badge variant="neutral">
              {EXERCISE_TYPE_LABELS[workout.category]}
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {workout.dayDate}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            {workout.title}
          </h1>
        </div>

        <Button
          variant="outline"
          onClick={handleDelete}
          loading={deleting}
          data-testid="delete-workout-detail-btn"
          className="hover:text-danger hover:border-danger/40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Supprimer la séance</span>
        </Button>
      </div>

      {/* 4 cartes KPI réelles (zéro calorie brûlée inventée) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Durée totale
            </span>
            <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <span
            data-testid="detail-duration"
            className="metric-numeral text-2xl font-extrabold text-body block"
          >
            {workout.durationMin !== null
              ? `${workout.durationMin} min`
              : summary.totalEntriesDurationSec > 0
                ? formatDurationSeconds(summary.totalEntriesDurationSec)
                : '—'}
          </span>
          <p className="text-[11px] text-muted">Dépense calorique non estimée</p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Volume déplacé
            </span>
            <Weight className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span
            data-testid="detail-volume"
            className="metric-numeral text-2xl font-extrabold text-primary block"
          >
            {summary.totalVolumeKg !== null
              ? `${summary.totalVolumeKg.toLocaleString('fr-FR')} kg`
              : '—'}
          </span>
          <p className="text-[11px] text-muted">
            {summary.totalReps > 0
              ? `${summary.totalReps} répétitions cumulées`
              : 'Hors poids du corps'}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Séries validées
            </span>
            <Dumbbell className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span
            data-testid="detail-sets"
            className="metric-numeral text-2xl font-extrabold text-body block"
          >
            {summary.totalSets}
          </span>
          <p className="text-[11px] text-muted">
            {summary.exerciseCount} exercice(s) réalisé(s)
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Distance cardio
            </span>
            <Route className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <span
            data-testid="detail-distance"
            className="metric-numeral text-2xl font-extrabold text-secondary block"
          >
            {summary.totalDistanceKm !== null
              ? `${summary.totalDistanceKm} km`
              : '—'}
          </span>
          <p className="text-[11px] text-muted">
            {summary.paceMinPerKm
              ? `Allure moyenne : ${summary.paceMinPerKm}`
              : 'Aucune distance saisie'}
          </p>
        </Card>
      </div>

      {/* Liste détaillée des exercices + Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          <h2 className="text-lg font-bold text-body">
            Exercices réalisés ({workout.entries.length})
          </h2>

          {workout.entries.map((entry, idx) => (
            <Card key={entry.id} padding="md" className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary-on-container text-xs font-extrabold">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-body">
                      {entry.exerciseNameSnapshot}
                    </h3>
                    <Badge variant="neutral" className="mt-1">
                      {EXERCISE_TYPE_LABELS[entry.exerciseType]}
                    </Badge>
                  </div>
                </div>

                {entry.volumeKg !== null && (
                  <Badge variant="primary">
                    {entry.volumeKg.toLocaleString('fr-FR')} kg
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {entry.sets !== null && (
                  <div className="rounded-xl bg-surface-low p-2.5">
                    <span className="block text-[11px] text-muted">Séries</span>
                    <span className="metric-numeral text-sm font-bold text-body">
                      {entry.sets}
                    </span>
                  </div>
                )}
                {entry.reps !== null && (
                  <div className="rounded-xl bg-surface-low p-2.5">
                    <span className="block text-[11px] text-muted">
                      Répétitions
                    </span>
                    <span className="metric-numeral text-sm font-bold text-body">
                      {entry.reps}
                    </span>
                  </div>
                )}
                {entry.loadKg !== null && (
                  <div className="rounded-xl bg-surface-low p-2.5">
                    <span className="block text-[11px] text-muted">Charge</span>
                    <span className="metric-numeral text-sm font-bold text-primary">
                      {entry.loadKg > 0 ? `${entry.loadKg} kg` : 'Poids du corps'}
                    </span>
                  </div>
                )}
                {entry.durationSec !== null && (
                  <div className="rounded-xl bg-surface-low p-2.5">
                    <span className="block text-[11px] text-muted">Durée</span>
                    <span className="metric-numeral text-sm font-bold text-body">
                      {formatDurationSeconds(entry.durationSec)}
                    </span>
                  </div>
                )}
                {entry.distanceKm !== null && (
                  <div className="rounded-xl bg-surface-low p-2.5">
                    <span className="block text-[11px] text-muted">
                      Distance
                    </span>
                    <span className="metric-numeral text-sm font-bold text-secondary">
                      {entry.distanceKm} km
                    </span>
                  </div>
                )}
              </div>

              {entry.notes && (
                <p className="text-xs text-muted">{entry.notes}</p>
              )}
            </Card>
          ))}
        </div>

        {/* Colonne droite : Notes de l'athlète */}
        <Card padding="md" className="lg:col-span-4 space-y-4">
          <CardHeader className="mb-0">
            <div>
              <CardTitle>Notes de séance</CardTitle>
              <CardDescription>Ressenti, récupération, ajustements</CardDescription>
            </div>
          </CardHeader>

          <form onSubmit={handleSaveNotes} className="space-y-3">
            <Input
              label="Observations"
              placeholder="Ajoutez vos notes post-séance..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              loading={savingNotes}
              className="w-full"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enregistrer les notes</span>
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
