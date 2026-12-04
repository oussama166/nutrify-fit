'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  Check,
  Compass,
  Plus,
  Trophy,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Progress,
  Select,
  useToast,
} from '@/components/ui';
import {
  CHALLENGE_BOUNDS,
  CHALLENGE_METRIC_DEFAULT_UNITS,
  CHALLENGE_METRIC_LABELS,
  CHALLENGE_METRIC_TYPES,
  CHALLENGE_STATUS_LABELS,
  CHALLENGE_TEMPLATES,
  computeChallengeDurationDays,
  formatShortDateFr,
  JOURNEY_STATUS_LABELS,
  JOURNEY_TEMPLATES,
  type ChallengeMetricTypeCode,
  type ChallengeStatusCode,
  type ChallengeTemplate,
  type JourneyTemplate,
} from '@/lib/domain/challenges';
import { shiftDayDate } from '@/lib/domain/date';
import type {
  ChallengesHubOverview,
  SerializedChallenge,
  SerializedJourney,
} from '@/lib/services/challenge-service';
import { cn } from '@/lib/cn';
import {
  getChallengeStatusVariant,
  getJourneyStatusVariant,
} from './challenge-ui-helpers';

const STATUS_TABS: Array<{ value: 'ALL' | ChallengeStatusCode; label: string }> =
  [
    { value: 'ALL', label: 'Tous' },
    { value: 'ACTIVE', label: 'En cours' },
    { value: 'PAUSED', label: 'En pause' },
    { value: 'COMPLETED', label: 'Terminés' },
    { value: 'DRAFT', label: 'Brouillons' },
  ];

export function ChallengesHubClient({
  initialOverview,
}: {
  initialOverview: ChallengesHubOverview;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [challenges, setChallenges] = React.useState<SerializedChallenge[]>(
    initialOverview.challenges
  );
  const [journeys, setJourneys] = React.useState<SerializedJourney[]>(
    initialOverview.journeys
  );
  const [statusFilter, setStatusFilter] = React.useState<
    'ALL' | ChallengeStatusCode
  >('ALL');
  const [metricFilter, setMetricFilter] = React.useState<
    'ALL' | ChallengeMetricTypeCode
  >('ALL');

  // Dialogue création de challenge
  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [metricType, setMetricType] =
    React.useState<ChallengeMetricTypeCode>('WATER_DAYS');
  const [targetValue, setTargetValue] = React.useState('7');
  const [dailyThreshold, setDailyThreshold] = React.useState(
    String(initialOverview.dailyWaterTargetMl || 2000)
  );
  const [unit, setUnit] = React.useState('jours');
  const [startDate, setStartDate] = React.useState(
    initialOverview.todayDayDate
  );
  const [endDate, setEndDate] = React.useState(
    shiftDayDate(initialOverview.todayDayDate, 6)
  );
  const [initialStatus, setInitialStatus] = React.useState<'ACTIVE' | 'DRAFT'>(
    'ACTIVE'
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [launchingTemplateId, setLaunchingTemplateId] = React.useState<
    string | null
  >(null);

  const filteredChallenges = React.useMemo(() => {
    return challenges.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (metricFilter !== 'ALL' && c.metricType !== metricFilter) return false;
      return true;
    });
  }, [challenges, statusFilter, metricFilter]);

  const activeChallengesCount = challenges.filter(
    (c) => c.status === 'ACTIVE'
  ).length;
  const completedChallengesCount = challenges.filter(
    (c) => c.status === 'COMPLETED'
  ).length;
  const activeJourneysCount = journeys.filter(
    (j) => j.status === 'ACTIVE'
  ).length;
  const completedStepsCount = journeys.reduce(
    (acc, j) => acc + j.progress.completedSteps,
    0
  );

  const featuredJourney =
    journeys.find((j) => j.status === 'ACTIVE') ?? journeys[0] ?? null;

  const durationDays = computeChallengeDurationDays(startDate, endDate);

  function applyMetricDefaults(nextMetric: ChallengeMetricTypeCode) {
    setMetricType(nextMetric);
    setUnit(CHALLENGE_METRIC_DEFAULT_UNITS[nextMetric]);
    if (nextMetric === 'WATER_DAYS' || nextMetric === 'MEAL_DAYS') {
      const safeDays = Math.max(1, Math.min(90, durationDays));
      setTargetValue(String(safeDays));
    } else if (nextMetric === 'WORKOUT_SESSIONS') {
      setTargetValue('4');
    } else if (nextMetric === 'COMBAT_SESSIONS') {
      setTargetValue('3');
    } else {
      setTargetValue('5');
    }
  }

  function openWithTemplate(tpl: ChallengeTemplate) {
    setTitle(tpl.title);
    setDescription(tpl.description);
    setMetricType(tpl.metricType);
    setTargetValue(String(tpl.targetValue));
    setDailyThreshold(
      String(tpl.dailyThreshold ?? initialOverview.dailyWaterTargetMl ?? 2000)
    );
    setUnit(tpl.unit);
    setStartDate(initialOverview.todayDayDate);
    setEndDate(
      shiftDayDate(initialOverview.todayDayDate, Math.max(0, tpl.durationDays - 1))
    );
    setInitialStatus('ACTIVE');
    setFormError(null);
    setCreateOpen(true);
  }

  function openBlankDialog() {
    setTitle('');
    setDescription('');
    setMetricType('MANUAL_COUNT');
    setTargetValue('5');
    setUnit('validations');
    setStartDate(initialOverview.todayDayDate);
    setEndDate(shiftDayDate(initialOverview.todayDayDate, 6));
    setInitialStatus('ACTIVE');
    setFormError(null);
    setCreateOpen(true);
  }

  async function handleCreateChallenge(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: description.trim() || null,
          metricType,
          targetValue: Number(targetValue),
          dailyThreshold:
            metricType === 'WATER_DAYS' ? Number(dailyThreshold) : null,
          unit: unit.trim() || CHALLENGE_METRIC_DEFAULT_UNITS[metricType],
          startDate,
          endDate,
          status: initialStatus,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? 'Impossible de créer ce challenge.');
        return;
      }

      setChallenges((prev) => [data.challenge, ...prev]);
      setCreateOpen(false);
      addToast({
        title: 'Challenge créé',
        description: data.challenge.title,
        variant: 'success',
      });
      router.refresh();
    } catch {
      setFormError('Erreur réseau.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStartJourneyTemplate(tpl: JourneyTemplate) {
    setLaunchingTemplateId(tpl.id);
    try {
      const res = await fetch('/api/journeys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: tpl.title,
          description: tpl.description,
          category: tpl.category,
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
      setLaunchingTemplateId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* En-tête sobre (unslop-ui : zéro eyebrow pill, zéro sous-titre redondant) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Challenges &amp; parcours
          </h1>
          <p className="text-sm text-muted mt-1">
            Objectifs personnels configurables sur 1 à 90 jours et étapes de
            progression.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/journeys"
            data-testid="open-journeys-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Parcours ({journeys.length})</span>
          </Link>
          <Button
            onClick={openBlankDialog}
            data-testid="open-create-challenge-btn"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nouveau challenge</span>
          </Button>
        </div>
      </div>

      {/* Synthèse factuelle */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1">
          <p className="text-xs font-medium text-muted">Challenges en cours</p>
          <p
            data-testid="hub-kpi-active-challenges"
            className="metric-numeral text-2xl font-extrabold text-body"
          >
            {activeChallengesCount}
          </p>
        </Card>
        <Card padding="md" className="space-y-1">
          <p className="text-xs font-medium text-muted">Challenges terminés</p>
          <p
            data-testid="hub-kpi-completed-challenges"
            className="metric-numeral text-2xl font-extrabold text-body"
          >
            {completedChallengesCount}
          </p>
        </Card>
        <Card padding="md" className="space-y-1">
          <p className="text-xs font-medium text-muted">Parcours actifs</p>
          <p
            data-testid="hub-kpi-active-journeys"
            className="metric-numeral text-2xl font-extrabold text-body"
          >
            {activeJourneysCount}
          </p>
        </Card>
        <Card padding="md" className="space-y-1">
          <p className="text-xs font-medium text-muted">Étapes validées</p>
          <p
            data-testid="hub-kpi-completed-steps"
            className="metric-numeral text-2xl font-extrabold text-body"
          >
            {completedStepsCount}
          </p>
        </Card>
      </div>

      {/* Section 1 : Challenges */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-body">Mes challenges</h2>

          <div
            role="tablist"
            aria-label="Filtrer par statut"
            className="flex flex-wrap items-center gap-1.5"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  data-testid={`challenge-status-tab-${tab.value}`}
                  className={cn(
                    'h-8 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-low text-muted hover:text-body'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtre discret par type de métrique */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMetricFilter('ALL')}
            className={cn(
              'h-7 rounded-full px-3 text-xs font-medium border transition-colors cursor-pointer',
              metricFilter === 'ALL'
                ? 'border-primary bg-primary-container text-primary-on-container'
                : 'border-line-subtle bg-surface-card text-muted hover:text-body'
            )}
          >
            Tous les types
          </button>
          {CHALLENGE_METRIC_TYPES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setMetricFilter(code)}
              className={cn(
                'h-7 rounded-full px-3 text-xs font-medium border transition-colors cursor-pointer',
                metricFilter === code
                  ? 'border-primary bg-primary-container text-primary-on-container'
                  : 'border-line-subtle bg-surface-card text-muted hover:text-body'
              )}
            >
              {CHALLENGE_METRIC_LABELS[code]}
            </button>
          ))}
        </div>

        {filteredChallenges.length === 0 ? (
          <Card padding="lg" className="space-y-6">
            <EmptyState
              icon={<Trophy className="h-6 w-6" aria-hidden="true" />}
              title={
                challenges.length === 0
                  ? 'Aucun challenge en cours'
                  : 'Aucun challenge pour ce filtre'
              }
              description={
                challenges.length === 0
                  ? 'Créez un objectif mesurable ou choisissez un modèle ajustable.'
                  : 'Changez de statut ou de type pour afficher vos autres challenges.'
              }
              action={
                <Button onClick={openBlankDialog} size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Créer un challenge</span>
                </Button>
              }
            />

            {challenges.length === 0 && (
              <div className="border-t border-line-subtle pt-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Modèles prêts à ajuster
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {CHALLENGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => openWithTemplate(tpl)}
                      data-testid={`challenge-template-${tpl.id}`}
                      className="flex items-start justify-between gap-3 rounded-xl bg-surface-low p-3.5 text-left hover:bg-surface-high transition-colors cursor-pointer"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-body">
                          {tpl.title}
                        </p>
                        <p className="text-xs text-muted">{tpl.description}</p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-muted mt-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ) : (
          <div
            data-testid="challenges-grid"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          >
            {filteredChallenges.map((challenge) => {
              const visibleDays = challenge.dailyBreakdown.slice(-7);
              return (
                <Card
                  key={challenge.id}
                  padding="md"
                  className="flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-muted">
                        {CHALLENGE_METRIC_LABELS[challenge.metricType]}
                      </span>
                      <Badge
                        variant={getChallengeStatusVariant(challenge.status)}
                      >
                        {CHALLENGE_STATUS_LABELS[challenge.status]}
                      </Badge>
                    </div>

                    <div>
                      <Link
                        href={`/challenges/${challenge.id}`}
                        className="text-base font-bold text-body hover:text-primary transition-colors"
                      >
                        {challenge.title}
                      </Link>
                      {challenge.description && (
                        <p className="text-xs text-muted mt-1 line-clamp-2">
                          {challenge.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 rounded-xl bg-surface-low p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs text-muted">Progression</span>
                        <span className="metric-numeral text-sm font-bold text-body">
                          {challenge.progress.currentValue} /{' '}
                          {challenge.targetValue} {challenge.unit}{' '}
                          <span className="text-primary">
                            ({challenge.progress.percentage}%)
                          </span>
                        </span>
                      </div>
                      <Progress
                        value={challenge.progress.percentage}
                        label={`Progression de ${challenge.title}`}
                        variant={
                          challenge.status === 'COMPLETED'
                            ? 'secondary'
                            : 'primary'
                        }
                      />

                      {/* Aperçu 7 derniers jours pour les défis quotidiens */}
                      {(challenge.metricType === 'WATER_DAYS' ||
                        challenge.metricType === 'MEAL_DAYS') &&
                        visibleDays.length > 0 && (
                          <div className="flex items-center gap-1.5 pt-1">
                            {visibleDays.map((cell) => (
                              <span
                                key={cell.dayDate}
                                title={`${formatShortDateFr(cell.dayDate)}${cell.achieved ? ' — validé' : ''}`}
                                className={cn(
                                  'flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold',
                                  cell.achieved
                                    ? 'bg-primary text-on-primary'
                                    : cell.isToday
                                      ? 'border border-primary text-primary bg-surface-card'
                                      : 'bg-surface-high text-muted'
                                )}
                              >
                                {cell.achieved ? (
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  cell.dayDate.slice(8)
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {formatShortDateFr(challenge.startDate)} –{' '}
                        {formatShortDateFr(challenge.endDate)}
                      </span>
                    </span>
                    <Link
                      href={`/challenges/${challenge.id}`}
                      data-testid={`open-challenge-${challenge.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <span>Ouvrir</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2 : Parcours de progression */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-body">
            Parcours de progression
          </h2>
          <Link
            href="/journeys"
            className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Voir tous les parcours</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {featuredJourney ? (
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getJourneyStatusVariant(featuredJourney.status)}>
                    {JOURNEY_STATUS_LABELS[featuredJourney.status]}
                  </Badge>
                  {featuredJourney.category && (
                    <span className="text-xs font-medium text-muted">
                      {featuredJourney.category}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-body">
                  {featuredJourney.title}
                </h3>
                {featuredJourney.description && (
                  <p className="text-sm text-muted max-w-2xl">
                    {featuredJourney.description}
                  </p>
                )}
              </div>

              <div className="sm:text-right shrink-0">
                <p className="metric-numeral text-lg font-extrabold text-body">
                  {featuredJourney.progress.completedSteps} /{' '}
                  {featuredJourney.progress.actionableSteps} étapes
                </p>
                <p className="text-xs text-primary font-semibold">
                  {featuredJourney.progress.percentage}% complété
                </p>
              </div>
            </div>

            <Progress
              value={featuredJourney.progress.percentage}
              label={`Avancement du parcours ${featuredJourney.title}`}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {featuredJourney.steps.slice(0, 4).map((step, idx) => (
                <div
                  key={step.id}
                  className={cn(
                    'rounded-xl p-3.5 space-y-1.5',
                    step.status === 'IN_PROGRESS'
                      ? 'bg-primary-container/50 ring-1 ring-primary/30'
                      : 'bg-surface-low'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Étape {idx + 1}
                    </span>
                    {step.status === 'COMPLETED' && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-body">{step.title}</p>
                  {step.description && (
                    <p className="text-xs text-muted line-clamp-2">
                      {step.description}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Link
                href={`/journeys/${featuredJourney.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary hover:bg-primary-hover transition-colors"
              >
                <span>Gérer les étapes</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {JOURNEY_TEMPLATES.map((tpl) => (
              <Card
                key={tpl.id}
                padding="md"
                className="flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <span className="text-xs font-medium text-muted">
                    {tpl.category} · {tpl.steps.length} étapes
                  </span>
                  <h3 className="text-base font-bold text-body">{tpl.title}</h3>
                  <p className="text-xs text-muted">{tpl.description}</p>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={launchingTemplateId === tpl.id}
                  onClick={() => handleStartJourneyTemplate(tpl)}
                  data-testid={`start-journey-template-${tpl.id}`}
                >
                  <span>
                    {launchingTemplateId === tpl.id
                      ? 'Création…'
                      : 'Démarrer ce parcours'}
                  </span>
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Dialogue de création d'un challenge */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau challenge"
        description="Définissez un objectif mesurable sur 1 à 90 jours."
        className="max-w-xl max-h-[90vh] overflow-y-auto"
      >
        <form onSubmit={handleCreateChallenge} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-container px-3.5 py-2.5 text-sm text-danger-on-container"
            >
              {formError}
            </div>
          )}

          {/* Modèles rapides */}
          <div className="flex flex-wrap gap-1.5">
            {CHALLENGE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openWithTemplate(tpl)}
                className="rounded-full bg-surface-low px-3 py-1 text-xs font-medium text-muted hover:text-body hover:bg-surface-high transition-colors cursor-pointer"
              >
                {tpl.title}
              </button>
            ))}
          </div>

          <Input
            label="Titre du challenge"
            placeholder="Ex. Hydratation régulière 7 jours"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            data-testid="challenge-title-input"
          />

          <Select
            label="Type d’objectif"
            value={metricType}
            onChange={(e) =>
              applyMetricDefaults(e.target.value as ChallengeMetricTypeCode)
            }
            options={CHALLENGE_METRIC_TYPES.map((code) => ({
              value: code,
              label: CHALLENGE_METRIC_LABELS[code],
            }))}
            data-testid="challenge-metric-select"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Date de début"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              data-testid="challenge-start-date-input"
            />
            <Input
              label="Date de fin"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
              data-testid="challenge-end-date-input"
            />
          </div>

          <p className="text-xs text-muted">
            {durationDays >= 1
              ? `Durée configurée : ${durationDays} jour${durationDays > 1 ? 's' : ''} (maximum ${CHALLENGE_BOUNDS.maxDurationDays} jours).`
              : 'La date de fin doit être égale ou postérieure à la date de début.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Objectif cible"
              type="number"
              min={1}
              max={CHALLENGE_BOUNDS.targetBoundsByMetric[metricType].max}
              step="1"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              required
              data-testid="challenge-target-input"
            />
            <Input
              label="Unité"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              required
              data-testid="challenge-unit-input"
            />
          </div>

          {metricType === 'WATER_DAYS' && (
            <Input
              label="Seuil quotidien d’eau (ml)"
              type="number"
              min={CHALLENGE_BOUNDS.minWaterDailyMl}
              max={CHALLENGE_BOUNDS.maxWaterDailyMl}
              step={100}
              value={dailyThreshold}
              onChange={(e) => setDailyThreshold(e.target.value)}
              helperText={`Compris entre ${CHALLENGE_BOUNDS.minWaterDailyMl} et ${CHALLENGE_BOUNDS.maxWaterDailyMl} ml/jour.`}
              data-testid="challenge-water-threshold-input"
            />
          )}

          <Select
            label="Statut initial"
            value={initialStatus}
            onChange={(e) =>
              setInitialStatus(e.target.value as 'ACTIVE' | 'DRAFT')
            }
            options={[
              { value: 'ACTIVE', label: 'Actif dès maintenant' },
              { value: 'DRAFT', label: 'Brouillon (à démarrer plus tard)' },
            ]}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="challenge-desc"
              className="block text-sm font-medium text-body"
            >
              Description (optionnel)
            </label>
            <textarea
              id="challenge-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Repère personnel ou règle de validation…"
              className="w-full rounded-xl border border-line bg-surface-card px-3.5 py-2.5 text-sm text-body placeholder:text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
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
              data-testid="challenge-submit-btn"
            >
              {submitting ? 'Enregistrement…' : 'Créer le challenge'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
