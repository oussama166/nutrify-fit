'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  Dumbbell,
  Edit3,
  Flame,
  Info,
  Scale,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Progress,
  Select,
  useToast,
} from '@/components/ui';
import {
  ACTIVITY_LEVEL_LABELS,
  EQUIPMENT_ACCESS_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  PRIMARY_GOAL_LABELS,
  TRAINING_PREFERENCE_LABELS,
  type ActivityLevelCode,
  type BiologicalSexCode,
  type EquipmentAccessCode,
  type ExperienceLevelCode,
  type FullCoachingDiagnostic,
  type PrimaryGoalCode,
  type TrainingPreferenceCode,
} from '@/lib/domain/diagnostic';
import { SUPPORTED_TIMEZONES } from '@/lib/domain/date';
import type { OnboardingState } from '@/lib/services/onboarding-service';
import { cn } from '@/lib/cn';

const SEX_OPTIONS: Array<{ value: BiologicalSexCode; label: string }> = [
  { value: 'FEMALE', label: 'Femme' },
  { value: 'MALE', label: 'Homme' },
  { value: 'UNSPECIFIED', label: 'Non précisé (formule neutre)' },
];

const ACTIVITY_OPTIONS = Object.entries(ACTIVITY_LEVEL_LABELS) as Array<
  [ActivityLevelCode, (typeof ACTIVITY_LEVEL_LABELS)[ActivityLevelCode]]
>;

const GOAL_OPTIONS = Object.entries(PRIMARY_GOAL_LABELS) as Array<
  [PrimaryGoalCode, (typeof PRIMARY_GOAL_LABELS)[PrimaryGoalCode]]
>;

const EXPERIENCE_OPTIONS = Object.entries(EXPERIENCE_LEVEL_LABELS) as Array<
  [ExperienceLevelCode, string]
>;

const PREFERENCE_OPTIONS = Object.entries(TRAINING_PREFERENCE_LABELS) as Array<
  [TrainingPreferenceCode, string]
>;

const EQUIPMENT_OPTIONS = Object.entries(EQUIPMENT_ACCESS_LABELS) as Array<
  [EquipmentAccessCode, string]
>;

export function OnboardingClient({
  initialState,
}: {
  initialState: OnboardingState;
}) {
  const { addToast } = useToast();

  // Si le bilan est déjà complété, on affiche le diagnostic prêt (avec bouton "Modifier mon bilan")
  const [mode, setMode] = React.useState<'wizard' | 'result'>(
    initialState.diagnostic ? 'result' : 'wizard'
  );
  const [step, setStep] = React.useState<1 | 2 | 3>(1);

  // Étape 1 : Profil & morphologie
  const [biologicalSex, setBiologicalSex] = React.useState<BiologicalSexCode>(
    initialState.initialValues.biologicalSex
  );
  const [ageYears, setAgeYears] = React.useState(
    String(initialState.initialValues.ageYears)
  );
  const [heightCm, setHeightCm] = React.useState(
    String(initialState.initialValues.heightCm)
  );
  const [currentWeightKg, setCurrentWeightKg] = React.useState(
    String(initialState.initialValues.currentWeightKg)
  );
  const [targetWeightKg, setTargetWeightKg] = React.useState(
    initialState.initialValues.targetWeightKg !== null &&
      initialState.initialValues.targetWeightKg !== undefined
      ? String(initialState.initialValues.targetWeightKg)
      : ''
  );
  const [timezone, setTimezone] = React.useState(initialState.timezone);

  // Étape 2 : Objectif & rythme de vie
  const [primaryGoal, setPrimaryGoal] = React.useState<PrimaryGoalCode>(
    initialState.initialValues.primaryGoal
  );
  const [activityLevel, setActivityLevel] = React.useState<ActivityLevelCode>(
    initialState.initialValues.activityLevel
  );
  const [dietaryNotes, setDietaryNotes] = React.useState(
    initialState.initialValues.dietaryNotes ?? ''
  );

  // Étape 3 : Entraînement & contraintes
  const [trainingPreference, setTrainingPreference] =
    React.useState<TrainingPreferenceCode>(
      initialState.initialValues.trainingPreference
    );
  const [experienceLevel, setExperienceLevel] =
    React.useState<ExperienceLevelCode>(
      initialState.initialValues.experienceLevel
    );
  const [equipmentAccess, setEquipmentAccess] =
    React.useState<EquipmentAccessCode>(
      initialState.initialValues.equipmentAccess
    );
  const [weeklySessions, setWeeklySessions] = React.useState(
    initialState.initialValues.weeklySessions
  );
  const [sessionDurationMin, setSessionDurationMin] = React.useState(
    initialState.initialValues.sessionDurationMin
  );
  const [physicalConstraints, setPhysicalConstraints] = React.useState(
    initialState.initialValues.physicalConstraints ?? ''
  );
  const [createStarterJourney, setCreateStarterJourney] = React.useState(true);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [diagnostic, setDiagnostic] =
    React.useState<FullCoachingDiagnostic | null>(initialState.diagnostic);
  const [createdJourneyId, setCreatedJourneyId] = React.useState<string | null>(
    null
  );

  function validateStep1(): string | null {
    const age = Number(ageYears);
    const height = Number(heightCm);
    const weight = Number(currentWeightKg);
    if (!Number.isFinite(age) || age < 16 || age > 95) {
      return 'Indiquez un âge compris entre 16 et 95 ans.';
    }
    if (!Number.isFinite(height) || height < 130 || height > 230) {
      return 'Indiquez une taille comprise entre 130 et 230 cm.';
    }
    if (!Number.isFinite(weight) || weight < 35 || weight > 250) {
      return 'Indiquez un poids compris entre 35 et 250 kg.';
    }
    if (targetWeightKg.trim() !== '') {
      const target = Number(targetWeightKg);
      if (!Number.isFinite(target) || target < 35 || target > 250) {
        return 'Le poids cible doit être compris entre 35 et 250 kg.';
      }
    }
    return null;
  }

  function handleNextStep() {
    setError(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setError(err);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
    }
  }

  async function handleSubmitPlan(event: React.FormEvent) {
    event.preventDefault();
    if (step < 3) {
      handleNextStep();
      return;
    }
    setError(null);
    const err = validateStep1();
    if (err) {
      setError(err);
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          biologicalSex,
          ageYears: Number(ageYears),
          heightCm: Number(heightCm),
          currentWeightKg: Number(currentWeightKg),
          targetWeightKg:
            targetWeightKg.trim() === '' ? null : Number(targetWeightKg),
          timezone,
          activityLevel,
          primaryGoal,
          experienceLevel,
          trainingPreference,
          equipmentAccess,
          weeklySessions,
          sessionDurationMin,
          dietaryNotes: dietaryNotes.trim() || null,
          physicalConstraints: physicalConstraints.trim() || null,
          createStarterJourney,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ?? 'Impossible de générer votre bilan personnalisé.'
        );
        return;
      }

      setDiagnostic(data.diagnostic);
      setCreatedJourneyId(data.createdJourneyId ?? null);
      setMode('result');
      addToast({
        title: 'Bilan enregistré et objectifs appliqués',
        description: `${data.diagnostic.dailyCaloriesTarget} kcal/j · ${data.diagnostic.proteinTargetG} g protéines`,
        variant: 'success',
      });
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  }

  if (mode === 'result' && diagnostic) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
              Votre bilan &amp; plan personnalisé
            </h1>
            <p className="text-sm text-muted mt-1">
              Vos objectifs nutritionnels, hydriques et sportifs ont été
              appliqués à votre compte.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMode('wizard');
                setStep(1);
              }}
              data-testid="onboarding-edit-btn"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              <span>Modifier mon bilan</span>
            </Button>
            <Link
              href="/"
              data-testid="onboarding-go-dashboard-link"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary shadow-subtle hover:bg-primary-hover transition-colors"
            >
              <span>Aller au tableau de bord</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Synthèse énergétique principale */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card padding="lg" className="lg:col-span-7 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">
                  Apport quotidien recommandé
                </p>
                <p
                  data-testid="diagnostic-calories-target"
                  className="metric-numeral text-4xl font-extrabold text-body mt-1"
                >
                  {diagnostic.dailyCaloriesTarget.toLocaleString('fr-FR')}{' '}
                  <span className="text-base font-semibold text-muted">
                    kcal / jour
                  </span>
                </p>
              </div>
              <Flame className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-low p-3.5 text-sm">
              <div>
                <p className="text-xs text-muted">Métabolisme (BMR)</p>
                <p
                  data-testid="diagnostic-bmr"
                  className="metric-numeral font-bold text-body mt-0.5"
                >
                  {diagnostic.bmrKcal} kcal
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Maintenance (TDEE)</p>
                <p
                  data-testid="diagnostic-tdee"
                  className="metric-numeral font-bold text-body mt-0.5"
                >
                  {diagnostic.tdeeKcal} kcal
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Ajustement</p>
                <p className="metric-numeral font-bold text-primary mt-0.5">
                  {diagnostic.calorieDeltaFromTdee > 0 ? '+' : ''}
                  {diagnostic.calorieDeltaFromTdee} kcal
                </p>
              </div>
            </div>

            <p className="text-xs text-muted">{diagnostic.methodLabel}</p>
          </Card>

          <Card padding="lg" className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-body">
                Macros &amp; Hydratation
              </h2>
              <Droplets
                className="h-4 w-4 text-secondary-accent"
                aria-hidden="true"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-surface-low p-3">
                <p className="text-xs text-muted">Protéines</p>
                <p
                  data-testid="diagnostic-protein"
                  className="metric-numeral text-lg font-extrabold text-primary"
                >
                  {diagnostic.proteinTargetG} g
                </p>
                <p className="text-[11px] text-muted">
                  ~{diagnostic.proteinPerKg} g / kg
                </p>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <p className="text-xs text-muted">Glucides</p>
                <p
                  data-testid="diagnostic-carbs"
                  className="metric-numeral text-lg font-extrabold text-body"
                >
                  {diagnostic.carbsTargetG} g
                </p>
                <p className="text-[11px] text-muted">
                  Fibres : {diagnostic.fiberTargetG} g
                </p>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <p className="text-xs text-muted">Lipides</p>
                <p
                  data-testid="diagnostic-fat"
                  className="metric-numeral text-lg font-extrabold text-body"
                >
                  {diagnostic.fatTargetG} g
                </p>
                <p className="text-[11px] text-muted">
                  ~{diagnostic.fatPerKg} g / kg
                </p>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <p className="text-xs text-muted">Eau par jour</p>
                <p
                  data-testid="diagnostic-water"
                  className="metric-numeral text-lg font-extrabold text-secondary-accent"
                >
                  {(diagnostic.dailyWaterTargetMl / 1000)
                    .toFixed(1)
                    .replace('.', ',')}{' '}
                  L
                </p>
                <p className="text-[11px] text-muted">
                  {diagnostic.dailyWaterTargetMl} ml
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Repères morphologiques & projection de poids */}
        <Card padding="md" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <Scale className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-muted">IMC estimé</p>
              <p className="metric-numeral text-xl font-extrabold text-body">
                {diagnostic.bmi.toFixed(1).replace('.', ',')}
              </p>
              <p className="text-xs text-muted">{diagnostic.bmiCategory}</p>
            </div>
          </div>

          {diagnostic.weightProjection && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted">
                Trajectoire poids cible
              </p>
              <p className="text-sm font-bold text-body metric-numeral">
                {diagnostic.weightProjection.currentKg} kg →{' '}
                {diagnostic.weightProjection.targetKg} kg (
                {diagnostic.weightProjection.deltaKg > 0 ? '+' : ''}
                {diagnostic.weightProjection.deltaKg} kg)
              </p>
              {diagnostic.weightProjection.estimatedWeeks !== null &&
                diagnostic.weightProjection.estimatedWeeks > 0 && (
                  <p className="text-xs text-muted">
                    Rythme conseillé : ~
                    {diagnostic.weightProjection.recommendedWeeklyRateKg} kg /
                    semaine (environ {diagnostic.weightProjection.estimatedWeeks}{' '}
                    semaines).
                  </p>
                )}
              {diagnostic.weightProjection.cautionNote && (
                <p className="text-xs text-tertiary-accent font-medium">
                  {diagnostic.weightProjection.cautionNote}
                </p>
              )}
            </div>
          )}
        </Card>

        {/* Répartition indicative par repas */}
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-bold text-body">
            Répartition indicative sur la journée
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {diagnostic.mealDistribution.map((slot) => (
              <div
                key={slot.category}
                className="rounded-xl bg-surface-low p-3.5 space-y-1"
              >
                <p className="text-xs font-semibold text-muted">{slot.label}</p>
                <p className="metric-numeral text-lg font-extrabold text-body">
                  {slot.caloriesKcal} kcal
                </p>
                <p className="text-xs text-primary font-medium metric-numeral">
                  ~{slot.proteinG} g protéines ({slot.sharePct}%)
                </p>
              </div>
            ))}
          </div>
        </Card>

        {/* Plan d'entraînement hebdomadaire sur-mesure */}
        <Card padding="lg" data-testid="diagnostic-workout-plan" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-body">
                {diagnostic.workoutPlan.programTitle}
              </h2>
              <p className="text-sm text-muted mt-0.5">
                {diagnostic.workoutPlan.summary}
              </p>
            </div>
            <Dumbbell className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
          </div>

          {diagnostic.workoutPlan.constraintAdaptations.length > 0 && (
            <div className="rounded-xl bg-tertiary-container/40 px-4 py-3 text-xs text-body space-y-1">
              <p className="font-semibold">Adaptations selon vos précautions :</p>
              {diagnostic.workoutPlan.constraintAdaptations.map((note) => (
                <p key={note}>• {note}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {diagnostic.workoutPlan.sessions.map((session) => (
              <div
                key={`${session.dayLabel}-${session.title}`}
                className="rounded-xl bg-surface-low p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    {session.dayLabel}
                  </span>
                  <span className="text-xs font-medium text-muted">
                    {session.durationMin} min · {session.targetRpe}
                  </span>
                </div>
                <p className="text-sm font-bold text-body">{session.title}</p>
                <ul className="divide-y divide-line-subtle text-xs">
                  {session.blocks.map((block) => (
                    <li
                      key={block.name}
                      className="py-1.5 flex items-baseline justify-between gap-2"
                    >
                      <span className="text-body">{block.name}</span>
                      <span className="font-semibold text-muted shrink-0 metric-numeral">
                        {block.prescription}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {createdJourneyId && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line-subtle">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Parcours de démarrage 4 semaines créé dans vos parcours.</span>
              </span>
              <Link
                href={`/journeys/${createdJourneyId}`}
                data-testid="onboarding-journey-link"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Ouvrir le parcours →
              </Link>
            </div>
          )}
        </Card>

        {/* Conseils pratiques & mention honnête */}
        <Card padding="md" className="space-y-3">
          <h2 className="text-base font-bold text-body">
            Points d’attention &amp; suivi
          </h2>
          <ul className="space-y-2 text-sm text-body/90">
            {diagnostic.coachingNotes.map((note) => (
              <li key={note} className="flex items-start gap-2">
                <Check
                  className="h-4 w-4 text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{note}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-start gap-2 pt-2 border-t border-line-subtle text-xs text-muted">
            <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{diagnostic.disclaimer}</span>
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Bilan personnalisé
          </h1>
          <p className="text-sm text-muted mt-1">
            Étape {step} sur 3 — Renseignez vos repères pour calculer vos
            calories, macros et séances adaptées.
          </p>
        </div>

        <Link
          href="/"
          data-testid="onboarding-skip-link"
          className="text-xs font-semibold text-muted hover:text-body shrink-0 pt-2"
        >
          Passer pour l’instant
        </Link>
      </div>

      <Progress
        value={(step / 3) * 100}
        label={`Étape ${step} sur 3`}
        size="sm"
      />

      <Card padding="lg">
        <form onSubmit={handleSubmitPlan} className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-container px-4 py-3 text-sm text-danger-on-container"
            >
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ClipboardCheck
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-bold text-body">
                  Votre profil &amp; morphologie
                </h2>
              </div>

              <Select
                label="Sexe biologique (pour le calcul du métabolisme)"
                value={biologicalSex}
                onChange={(e) =>
                  setBiologicalSex(e.target.value as BiologicalSexCode)
                }
                options={SEX_OPTIONS}
                data-testid="onboarding-sex-select"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Âge (ans)"
                  type="number"
                  min={16}
                  max={95}
                  value={ageYears}
                  onChange={(e) => setAgeYears(e.target.value)}
                  required
                  data-testid="onboarding-age-input"
                />
                <Input
                  label="Taille (cm)"
                  type="number"
                  min={130}
                  max={230}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  required
                  data-testid="onboarding-height-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Poids actuel (kg)"
                  type="number"
                  step="0.1"
                  min={35}
                  max={250}
                  value={currentWeightKg}
                  onChange={(e) => setCurrentWeightKg(e.target.value)}
                  required
                  data-testid="onboarding-weight-input"
                />
                <Input
                  label="Poids cible (kg, optionnel)"
                  type="number"
                  step="0.1"
                  min={35}
                  max={250}
                  placeholder="Ex. 70"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  data-testid="onboarding-target-weight-input"
                />
              </div>

              <Select
                label="Fuseau horaire"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={SUPPORTED_TIMEZONES}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-body">
                Objectif &amp; rythme quotidien
              </h2>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-body">
                  Objectif principal
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {GOAL_OPTIONS.map(([code, meta]) => {
                    const active = primaryGoal === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setPrimaryGoal(code)}
                        data-testid={`onboarding-goal-${code}`}
                        className={cn(
                          'rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                          active
                            ? 'border-primary bg-primary-container/50 text-body'
                            : 'border-line bg-surface-card text-body hover:bg-surface-low'
                        )}
                      >
                        <p className="text-sm font-bold">{meta.label}</p>
                        <p className="text-xs text-muted mt-0.5">
                          {meta.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-body">
                  Niveau d’activité quotidienne
                </p>
                <div className="space-y-2">
                  {ACTIVITY_OPTIONS.map(([code, meta]) => {
                    const active = activityLevel === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setActivityLevel(code)}
                        data-testid={`onboarding-activity-${code}`}
                        className={cn(
                          'w-full rounded-xl border px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer',
                          active
                            ? 'border-primary bg-primary-container/50'
                            : 'border-line bg-surface-card hover:bg-surface-low'
                        )}
                      >
                        <div>
                          <p className="text-sm font-bold text-body">
                            {meta.label}
                          </p>
                          <p className="text-xs text-muted">{meta.detail}</p>
                        </div>
                        {active && (
                          <Badge variant="primary">Sélectionné</Badge>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Input
                label="Préférences ou contraintes alimentaires (optionnel)"
                placeholder="Ex. Végétarien, sans lactose, allergie arachides…"
                value={dietaryNotes}
                onChange={(e) => setDietaryNotes(e.target.value)}
                data-testid="onboarding-dietary-notes"
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-body">
                Entraînement &amp; précautions
              </h2>

              <Select
                label="Style d’entraînement souhaité"
                value={trainingPreference}
                onChange={(e) =>
                  setTrainingPreference(e.target.value as TrainingPreferenceCode)
                }
                options={PREFERENCE_OPTIONS.map(([value, label]) => ({
                  value,
                  label,
                }))}
                data-testid="onboarding-preference-select"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Niveau actuel"
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(e.target.value as ExperienceLevelCode)
                  }
                  options={EXPERIENCE_OPTIONS.map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  data-testid="onboarding-experience-select"
                />
                <Select
                  label="Matériel disponible"
                  value={equipmentAccess}
                  onChange={(e) =>
                    setEquipmentAccess(e.target.value as EquipmentAccessCode)
                  }
                  options={EQUIPMENT_OPTIONS.map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  data-testid="onboarding-equipment-select"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-body">
                    Séances par semaine ({weeklySessions})
                  </p>
                  <div className="flex gap-1.5">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setWeeklySessions(n)}
                        data-testid={`onboarding-sessions-${n}`}
                        className={cn(
                          'flex-1 h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer metric-numeral',
                          weeklySessions === n
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-low text-body hover:bg-surface-high'
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-body">
                    Durée par séance
                  </p>
                  <div className="flex gap-1.5">
                    {[30, 45, 60].map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setSessionDurationMin(min)}
                        data-testid={`onboarding-duration-${min}`}
                        className={cn(
                          'flex-1 h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer metric-numeral',
                          sessionDurationMin === min
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-low text-body hover:bg-surface-high'
                        )}
                      >
                        {min} min
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <Input
                label="Zones sensibles ou blessures à ménager (optionnel)"
                placeholder="Ex. Genoux sensibles, bas du dos, épaule droite…"
                value={physicalConstraints}
                onChange={(e) => setPhysicalConstraints(e.target.value)}
                data-testid="onboarding-constraints-input"
              />

              <label className="flex items-start gap-2.5 rounded-xl bg-surface-low p-3.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={createStarterJourney}
                  onChange={(e) => setCreateStarterJourney(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-line text-primary focus:ring-primary"
                />
                <span>
                  <span className="font-semibold text-body block">
                    Créer mon parcours de démarrage 4 semaines
                  </span>
                  <span className="text-xs text-muted">
                    Génère 4 jalons hebdomadaires dans Challenges &amp; parcours.
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* Boutons navigation wizard */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-line-subtle">
            {step > 1 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Précédent</span>
              </Button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <Button
                key="onboarding-next"
                type="button"
                onClick={handleNextStep}
                data-testid="onboarding-next-btn"
              >
                <span>Continuer</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                key="onboarding-submit"
                type="submit"
                disabled={submitting}
                data-testid="onboarding-submit-btn"
              >
                <span>
                  {submitting
                    ? 'Calcul du bilan…'
                    : 'Calculer mon bilan et appliquer'}
                </span>
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
