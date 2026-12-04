'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Progress,
  useToast,
} from '@/components/ui';
import {
  JOURNEY_STATUS_LABELS,
  JOURNEY_TEMPLATES,
  type JourneyStatusCode,
  type JourneyTemplate,
} from '@/lib/domain/challenges';
import type { SerializedJourney } from '@/lib/services/challenge-service';
import { cn } from '@/lib/cn';
import { getJourneyStatusVariant } from './challenge-ui-helpers';

function formatIsoDateFr(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function JourneysClient({
  initialJourneys,
}: {
  initialJourneys: SerializedJourney[];
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [journeys, setJourneys] =
    React.useState<SerializedJourney[]>(initialJourneys);
  const [statusFilter, setStatusFilter] = React.useState<
    'ALL' | JourneyStatusCode
  >('ALL');

  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [description, setDescription] = React.useState('');
  const nextDraftIdRef = React.useRef(4);
  const [stepDrafts, setStepDrafts] = React.useState<
    Array<{ localId: string; title: string; description: string }>
  >([
    { localId: 'step-1', title: '', description: '' },
    { localId: 'step-2', title: '', description: '' },
    { localId: 'step-3', title: '', description: '' },
  ]);
  const [submitting, setSubmitting] = React.useState(false);
  const [launchingId, setLaunchingId] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    if (statusFilter === 'ALL') return journeys;
    return journeys.filter((j) => j.status === statusFilter);
  }, [journeys, statusFilter]);

  function openNewDialog() {
    setTitle('');
    setCategory('');
    setDescription('');
    const base = nextDraftIdRef.current;
    nextDraftIdRef.current += 3;
    setStepDrafts([
      { localId: `step-${base}`, title: '', description: '' },
      { localId: `step-${base + 1}`, title: '', description: '' },
      { localId: `step-${base + 2}`, title: '', description: '' },
    ]);
    setFormError(null);
    setCreateOpen(true);
  }

  function updateStepDraft(
    localId: string,
    field: 'title' | 'description',
    value: string
  ) {
    setStepDrafts((prev) =>
      prev.map((step) =>
        step.localId === localId ? { ...step, [field]: value } : step
      )
    );
  }

  function addStepDraft() {
    if (stepDrafts.length >= 20) return;
    const id = `step-${nextDraftIdRef.current++}`;
    setStepDrafts((prev) => [
      ...prev,
      { localId: id, title: '', description: '' },
    ]);
  }

  function removeStepDraft(localId: string) {
    if (stepDrafts.length <= 1) return;
    setStepDrafts((prev) => prev.filter((step) => step.localId !== localId));
  }

  async function handleCreateJourney(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const validSteps = stepDrafts
      .map((s) => ({
        title: s.title.trim(),
        description: s.description.trim() || null,
      }))
      .filter((s) => s.title.length > 0);

    if (validSteps.length === 0) {
      setFormError('Ajoutez au moins une étape avec un titre.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/journeys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category: category.trim() || null,
          description: description.trim() || null,
          status: 'ACTIVE',
          steps: validSteps,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? 'Impossible de créer ce parcours.');
        return;
      }
      setJourneys((prev) => [data.journey, ...prev]);
      setCreateOpen(false);
      addToast({
        title: 'Parcours créé',
        description: data.journey.title,
        variant: 'success',
      });
      router.push(`/journeys/${data.journey.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStartTemplate(tpl: JourneyTemplate) {
    setLaunchingId(tpl.id);
    try {
      const res = await fetch('/api/journeys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: tpl.title,
          category: tpl.category,
          description: tpl.description,
          status: 'ACTIVE',
          steps: tpl.steps,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Création impossible',
          description: data.error ?? 'Réessayez dans un instant.',
          variant: 'error',
        });
        return;
      }
      setJourneys((prev) => [data.journey, ...prev]);
      addToast({
        title: 'Parcours démarré',
        description: data.journey.title,
        variant: 'success',
      });
      router.push(`/journeys/${data.journey.id}`);
    } finally {
      setLaunchingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/challenges"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-body transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Challenges &amp; parcours</span>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Parcours de progression
          </h1>
          <p className="text-sm text-muted mt-1">
            Avancez étape par étape avec suivi des statuts et dates de
            complétion.
          </p>
        </div>

        <Button
          onClick={openNewDialog}
          data-testid="open-create-journey-btn"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouveau parcours</span>
        </Button>
      </div>

      {/* Filtres de statut */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { value: 'ALL', label: 'Tous' },
            { value: 'ACTIVE', label: 'En cours' },
            { value: 'COMPLETED', label: 'Terminés' },
            { value: 'PAUSED', label: 'En pause' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={cn(
              'h-8 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer',
              statusFilter === tab.value
                ? 'bg-primary text-on-primary'
                : 'bg-surface-low text-muted hover:text-body'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card padding="lg">
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="Aucun parcours dans cette vue"
            description="Créez un parcours personnalisé ou choisissez un modèle prêt à l’emploi."
            action={
              <Button size="sm" onClick={openNewDialog}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Créer un parcours</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div
          data-testid="journeys-list"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {filtered.map((journey) => (
            <Card
              key={journey.id}
              padding="md"
              className="flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-muted">
                    {journey.category || 'Parcours personnel'}
                  </span>
                  <Badge variant={getJourneyStatusVariant(journey.status)}>
                    {JOURNEY_STATUS_LABELS[journey.status]}
                  </Badge>
                </div>

                <div>
                  <Link
                    href={`/journeys/${journey.id}`}
                    className="text-lg font-bold text-body hover:text-primary transition-colors"
                  >
                    {journey.title}
                  </Link>
                  {journey.description && (
                    <p className="text-xs text-muted mt-1 line-clamp-2">
                      {journey.description}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">
                      {journey.progress.completedSteps} /{' '}
                      {journey.progress.actionableSteps} étapes validées
                    </span>
                    <span className="font-bold text-primary metric-numeral">
                      {journey.progress.percentage}%
                    </span>
                  </div>
                  <Progress
                    value={journey.progress.percentage}
                    label={`Avancement de ${journey.title}`}
                    variant={
                      journey.status === 'COMPLETED' ? 'secondary' : 'primary'
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs text-muted">
                <span>
                  {journey.completedAt
                    ? `Terminé le ${formatIsoDateFr(journey.completedAt)}`
                    : `Démarré le ${formatIsoDateFr(journey.startedAt ?? journey.createdAt)}`}
                </span>
                <Link
                  href={`/journeys/${journey.id}`}
                  data-testid={`open-journey-${journey.id}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <span>Ouvrir</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modèles de parcours */}
      <section className="space-y-3 pt-2">
        <h2 className="text-base font-bold text-body">
          Modèles de parcours prêts à personnaliser
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {JOURNEY_TEMPLATES.map((tpl) => (
            <Card
              key={tpl.id}
              padding="md"
              className="flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted">
                  {tpl.category} · {tpl.steps.length} étapes
                </span>
                <h3 className="text-base font-bold text-body">{tpl.title}</h3>
                <p className="text-xs text-muted">{tpl.description}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={launchingId === tpl.id}
                onClick={() => handleStartTemplate(tpl)}
                data-testid={`template-journey-btn-${tpl.id}`}
              >
                {launchingId === tpl.id ? 'Création…' : 'Utiliser ce modèle'}
              </Button>
            </Card>
          ))}
        </div>
      </section>

      {/* Dialogue de création d'un parcours personnalisé */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau parcours"
        description="Structurez votre progression en étapes ordonnées."
        className="max-w-xl max-h-[90vh] overflow-y-auto"
      >
        <form onSubmit={handleCreateJourney} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-container px-3.5 py-2.5 text-sm text-danger-on-container"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Titre du parcours"
                placeholder="Ex. Reprise cardio 3 semaines"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                data-testid="journey-title-input"
              />
            </div>
            <Input
              label="Catégorie"
              placeholder="Ex. Boxe"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              data-testid="journey-category-input"
            />
          </div>

          <Input
            label="Description (optionnel)"
            placeholder="Objectif global de ce parcours"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-body">
                Étapes ordonnées ({stepDrafts.length})
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addStepDraft}
                data-testid="add-step-draft-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Ajouter une étape</span>
              </Button>
            </div>

            {stepDrafts.map((step, index) => (
              <div
                key={step.localId}
                className="flex items-start gap-2 rounded-xl bg-surface-low p-3"
              >
                <span className="mt-2.5 text-xs font-bold text-muted w-6 shrink-0">
                  #{index + 1}
                </span>
                <div className="flex-1 space-y-2">
                  <Input
                    label={`Étape ${index + 1}`}
                    placeholder={`Titre de l’étape ${index + 1}`}
                    value={step.title}
                    onChange={(e) =>
                      updateStepDraft(step.localId, 'title', e.target.value)
                    }
                    data-testid={`journey-step-title-${index}`}
                  />
                  <Input
                    placeholder="Repère ou détail (optionnel)"
                    value={step.description}
                    onChange={(e) =>
                      updateStepDraft(
                        step.localId,
                        'description',
                        e.target.value
                      )
                    }
                  />
                </div>
                {stepDrafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStepDraft(step.localId)}
                    aria-label={`Supprimer l'étape ${index + 1}`}
                    className="mt-2 rounded-lg p-1.5 text-muted hover:text-danger hover:bg-danger-container transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={submitting || title.trim().length < 2}
              data-testid="journey-submit-btn"
            >
              {submitting ? 'Création…' : 'Créer le parcours'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
