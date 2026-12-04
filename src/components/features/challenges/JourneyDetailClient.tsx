'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Pause,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Progress,
  useToast,
} from '@/components/ui';
import {
  JOURNEY_STATUS_LABELS,
  JOURNEY_STEP_STATUS_LABELS,
  type JourneyStatusCode,
  type JourneyStepStatusCode,
} from '@/lib/domain/challenges';
import type {
  SerializedJourney,
  SerializedJourneyStep,
} from '@/lib/services/challenge-service';
import { cn } from '@/lib/cn';
import {
  getJourneyStatusVariant,
  getStepStatusVariant,
} from './challenge-ui-helpers';

function formatIsoDateFr(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function JourneyDetailClient({
  initialJourney,
}: {
  initialJourney: SerializedJourney;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [journey, setJourney] =
    React.useState<SerializedJourney>(initialJourney);
  const [busyStepId, setBusyStepId] = React.useState<string | null>(null);
  const [notesByStep, setNotesByStep] = React.useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        initialJourney.steps.map((s) => [s.id, s.notes ?? ''])
      )
  );
  const [newStepTitle, setNewStepTitle] = React.useState('');
  const [newStepDescription, setNewStepDescription] = React.useState('');
  const [addingStep, setAddingStep] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleJourneyStatus(nextStatus: JourneyStatusCode) {
    const res = await fetch(`/api/journeys/${journey.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      addToast({ title: 'Mise à jour impossible', variant: 'error' });
      return;
    }
    const data = await res.json();
    setJourney(data.journey);
    addToast({
      title: `Parcours : ${JOURNEY_STATUS_LABELS[nextStatus]}`,
      variant: 'success',
    });
  }

  async function handleStepStatus(
    step: SerializedJourneyStep,
    nextStatus: JourneyStepStatusCode
  ) {
    setBusyStepId(step.id);
    try {
      const res = await fetch(`/api/journeys/${journey.id}/steps/${step.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        addToast({ title: 'Mise à jour impossible', variant: 'error' });
        return;
      }
      const data = await res.json();
      setJourney(data.journey);
      if (data.journey.status === 'COMPLETED') {
        addToast({
          title: 'Parcours terminé',
          description: data.journey.title,
          variant: 'success',
        });
      }
    } finally {
      setBusyStepId(null);
    }
  }

  async function handleSaveStepNotes(stepId: string) {
    setBusyStepId(stepId);
    try {
      const res = await fetch(`/api/journeys/${journey.id}/steps/${stepId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notesByStep[stepId]?.trim() || null }),
      });
      if (!res.ok) {
        addToast({ title: 'Enregistrement impossible', variant: 'error' });
        return;
      }
      const data = await res.json();
      setJourney(data.journey);
      addToast({ title: 'Note d’étape enregistrée', variant: 'success' });
    } finally {
      setBusyStepId(null);
    }
  }

  async function handleAddStep(event: React.FormEvent) {
    event.preventDefault();
    if (newStepTitle.trim().length < 2) return;
    setAddingStep(true);
    try {
      const res = await fetch(`/api/journeys/${journey.id}/steps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newStepTitle.trim(),
          description: newStepDescription.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Ajout impossible',
          description: data.error ?? 'Vérifiez le titre.',
          variant: 'error',
        });
        return;
      }
      setJourney(data.journey);
      setNewStepTitle('');
      setNewStepDescription('');
      addToast({ title: 'Étape ajoutée', variant: 'success' });
    } finally {
      setAddingStep(false);
    }
  }

  async function handleDeleteStep(stepId: string) {
    setBusyStepId(stepId);
    try {
      const res = await fetch(`/api/journeys/${journey.id}/steps/${stepId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        addToast({ title: 'Suppression impossible', variant: 'error' });
        return;
      }
      const data = await res.json();
      setJourney(data.journey);
      addToast({ title: 'Étape supprimée', variant: 'info' });
    } finally {
      setBusyStepId(null);
    }
  }

  async function handleDeleteJourney() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/journeys/${journey.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        addToast({ title: 'Suppression impossible', variant: 'error' });
        return;
      }
      addToast({
        title: 'Parcours supprimé',
        description: journey.title,
        variant: 'info',
      });
      router.push('/journeys');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/journeys"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-body transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Parcours de progression</span>
        </Link>

        <Button
          variant="ghost"
          size="sm"
          onClick={handleDeleteJourney}
          disabled={deleting}
          data-testid="journey-delete-btn"
          className="text-danger hover:bg-danger-container"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Supprimer</span>
        </Button>
      </div>

      {/* En-tête */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={getJourneyStatusVariant(journey.status)}
            data-testid="journey-detail-status"
          >
            {JOURNEY_STATUS_LABELS[journey.status]}
          </Badge>
          {journey.category && (
            <span className="text-xs font-medium text-muted">
              {journey.category}
            </span>
          )}
          <span className="text-xs text-muted">
            · Démarré le {formatIsoDateFr(journey.startedAt ?? journey.createdAt)}
          </span>
          {journey.completedAt && (
            <span
              data-testid="journey-completed-at"
              className="text-xs font-semibold text-primary"
            >
              · Terminé le {formatIsoDateFr(journey.completedAt)}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
          {journey.title}
        </h1>
        {journey.description && (
          <p className="text-sm text-muted">{journey.description}</p>
        )}
      </div>

      {/* Progression globale */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">Progression globale</p>
            <p
              data-testid="journey-detail-count"
              className="metric-numeral text-2xl font-extrabold text-body"
            >
              {journey.progress.completedSteps} /{' '}
              {journey.progress.actionableSteps}{' '}
              <span className="text-base font-semibold text-muted">
                étapes terminées
              </span>
            </p>
          </div>
          <p
            data-testid="journey-detail-percent"
            className="metric-numeral text-3xl font-extrabold text-primary"
          >
            {journey.progress.percentage}%
          </p>
        </div>

        <Progress
          value={journey.progress.percentage}
          size="lg"
          label={`Progression de ${journey.title}`}
          variant={journey.status === 'COMPLETED' ? 'secondary' : 'primary'}
        />

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line-subtle">
          {journey.status === 'ACTIVE' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleJourneyStatus('PAUSED')}
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
              <span>Mettre en pause</span>
            </Button>
          )}
          {(journey.status === 'PAUSED' || journey.status === 'DRAFT') && (
            <Button
              size="sm"
              onClick={() => handleJourneyStatus('ACTIVE')}
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Reprendre</span>
            </Button>
          )}
        </div>
      </Card>

      {/* Liste ordonnée des étapes */}
      <section className="space-y-3" data-testid="journey-steps-list">
        <h2 className="text-base font-bold text-body">
          Étapes du parcours ({journey.steps.length})
        </h2>

        {journey.steps.map((step, index) => {
          const isCompleted = step.status === 'COMPLETED';
          const isSkipped = step.status === 'SKIPPED';
          const isBusy = busyStepId === step.id;

          return (
            <Card
              key={step.id}
              padding="md"
              data-testid={`journey-step-card-${index}`}
              className={cn(
                'space-y-3 transition-colors',
                step.status === 'IN_PROGRESS' && 'ring-1 ring-primary/40'
              )}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleStepStatus(
                        step,
                        isCompleted ? 'TODO' : 'COMPLETED'
                      )
                    }
                    aria-label={
                      isCompleted
                        ? `Rouvrir l'étape ${step.title}`
                        : `Valider l'étape ${step.title}`
                    }
                    data-testid={`journey-step-toggle-${index}`}
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors cursor-pointer',
                      isCompleted
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-line bg-surface-low text-muted hover:border-primary hover:text-primary'
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </button>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={cn(
                          'text-base font-bold',
                          isCompleted || isSkipped
                            ? 'text-muted line-through'
                            : 'text-body'
                        )}
                      >
                        {step.title}
                      </h3>
                      <Badge variant={getStepStatusVariant(step.status)}>
                        {JOURNEY_STEP_STATUS_LABELS[step.status]}
                      </Badge>
                    </div>
                    {step.description && (
                      <p className="text-xs text-muted">{step.description}</p>
                    )}
                    {step.completedAt && (
                      <p className="text-[11px] font-medium text-primary">
                        Validée le {formatIsoDateFr(step.completedAt)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {!isCompleted && (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStepStatus(step, 'COMPLETED')}
                      data-testid={`journey-step-complete-btn-${index}`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Valider</span>
                    </Button>
                  )}
                  {step.status === 'TODO' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStepStatus(step, 'IN_PROGRESS')}
                    >
                      <span>En cours</span>
                    </Button>
                  )}
                  {!isSkipped && !isCompleted && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStepStatus(step, 'SKIPPED')}
                    >
                      <span>Ignorer</span>
                    </Button>
                  )}
                  {(isCompleted || isSkipped) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStepStatus(step, 'TODO')}
                    >
                      <span>Rouvrir</span>
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDeleteStep(step.id)}
                    aria-label={`Supprimer l'étape ${step.title}`}
                    className="rounded-lg p-1.5 text-muted hover:text-danger hover:bg-danger-container transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Note libre de l'étape */}
              <div className="flex items-center gap-2 pl-10">
                <input
                  type="text"
                  aria-label={`Note pour ${step.title}`}
                  placeholder="Ajouter une note personnelle sur cette étape…"
                  value={notesByStep[step.id] ?? ''}
                  onChange={(e) =>
                    setNotesByStep((prev) => ({
                      ...prev,
                      [step.id]: e.target.value,
                    }))
                  }
                  className="h-9 flex-1 rounded-xl border border-line-subtle bg-surface-low px-3 text-xs text-body placeholder:text-subtle focus:border-primary focus:outline-none"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => handleSaveStepNotes(step.id)}
                  aria-label={`Enregistrer la note de ${step.title}`}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </Card>
          );
        })}
      </section>

      {/* Ajouter une étape supplémentaire */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-sm font-bold text-body">Ajouter une étape</h2>
        <form
          onSubmit={handleAddStep}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-5">
            <Input
              label="Titre"
              placeholder="Ex. Bilan à 30 jours"
              value={newStepTitle}
              onChange={(e) => setNewStepTitle(e.target.value)}
              data-testid="new-journey-step-title"
            />
          </div>
          <div className="sm:col-span-5">
            <Input
              label="Détail (optionnel)"
              placeholder="Repère concret"
              value={newStepDescription}
              onChange={(e) => setNewStepDescription(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              className="w-full"
              disabled={addingStep || newStepTitle.trim().length < 2}
              data-testid="add-journey-step-btn"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
