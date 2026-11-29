'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Dumbbell,
  Flag,
  Flame,
  Info,
  Plus,
  Scale,
  TrendingDown,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Progress,
  Select,
  useToast,
} from '@/components/ui';
import {
  type DemoDashboardData,
  type DemoHydrationLog,
  type DemoMeal,
  summarizeHydration,
  summarizeLoggedMeals,
} from '@/lib/demo/dashboard-data';
import { cn } from '@/lib/cn';

type QuickActionKind = 'meal' | 'workout' | 'weight' | null;

function formatFrenchInt(value: number): string {
  return value.toLocaleString('fr-FR');
}

function formatLiters(ml: number): string {
  return (ml / 1000).toFixed(2).replace('.', ',');
}

export function DashboardClient({
  initialData,
}: {
  initialData: DemoDashboardData;
}) {
  const { addToast } = useToast();
  const [meals, setMeals] = React.useState<DemoMeal[]>(initialData.meals);
  const [hydrationLogs, setHydrationLogs] = React.useState<DemoHydrationLog[]>(
    initialData.hydrationLogs
  );
  const [activeDialog, setActiveDialog] = React.useState<QuickActionKind>(null);
  const [quickLabel, setQuickLabel] = React.useState('');
  const [quickValue, setQuickValue] = React.useState('');
  const [quickCategory, setQuickCategory] = React.useState('Collation');

  const mealSummary = React.useMemo(() => summarizeLoggedMeals(meals), [meals]);
  const totalWaterMl = React.useMemo(
    () => summarizeHydration(hydrationLogs),
    [hydrationLogs]
  );

  const caloriePct = Math.min(
    100,
    Math.round((mealSummary.calories / initialData.calorieTarget) * 100)
  );
  const remainingCalories = Math.max(
    0,
    initialData.calorieTarget - mealSummary.calories
  );

  const proteinPct = Math.min(
    100,
    Math.round((mealSummary.proteinG / initialData.macroTargets.proteinG) * 100)
  );
  const carbsPct = Math.min(
    100,
    Math.round((mealSummary.carbsG / initialData.macroTargets.carbsG) * 100)
  );
  const fatPct = Math.min(
    100,
    Math.round((mealSummary.fatG / initialData.macroTargets.fatG) * 100)
  );

  const waterPct = Math.min(
    100,
    Math.round((totalWaterMl / initialData.hydrationTargetMl) * 100)
  );
  const waterRemainingMl = Math.max(
    0,
    initialData.hydrationTargetMl - totalWaterMl
  );

  const weightTotalToLose = initialData.weight.startKg - initialData.weight.targetKg;
  const weightLostSoFar = initialData.weight.startKg - initialData.weight.latestKg;
  const weightProgressPct =
    weightTotalToLose > 0
      ? Math.max(0, Math.min(100, Math.round((weightLostSoFar / weightTotalToLose) * 100)))
      : 0;
  const weightRemainingKg = Math.max(
    0,
    Number((initialData.weight.latestKg - initialData.weight.targetKg).toFixed(1))
  );

  // SVG Ring calculation (r=68 => circumference ≈ 427.26)
  const ringCircumference = 2 * Math.PI * 68;
  const ringOffset = ringCircumference * (1 - caloriePct / 100);

  const handleAddWater = (amountMl: number) => {
    const newEntry: DemoHydrationLog = {
      id: `w-${Date.now()}`,
      label: amountMl === 250 ? 'Ajout rapide (verre)' : 'Ajout rapide (gourde)',
      amountMl,
      time: 'À l’instant',
    };
    setHydrationLogs((prev) => [newEntry, ...prev]);
    addToast({
      title: `+${amountMl} ml enregistrés (démo)`,
      description: `Total du jour : ${formatLiters(totalWaterMl + amountMl)} L`,
      variant: 'info',
    });
  };

  const handleValidateMeal = (mealId: string) => {
    const targetMeal = meals.find((m) => m.id === mealId);
    if (!targetMeal || targetMeal.status === 'logged') return;

    setMeals((prev) =>
      prev.map((m) => (m.id === mealId ? { ...m, status: 'logged' } : m))
    );
    addToast({
      title: `${targetMeal.slot} validé (démo)`,
      description: `+${targetMeal.calories} kcal et +${targetMeal.proteinG} g de protéines ajoutés au bilan.`,
      variant: 'success',
    });
  };

  const openQuickDialog = (kind: Exclude<QuickActionKind, null>) => {
    setQuickLabel('');
    setQuickValue('');
    setQuickCategory(kind === 'meal' ? 'Collation' : 'Musculation');
    setActiveDialog(kind);
  };

  const handleQuickDialogSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const labelMap = {
      meal: 'Repas enregistré en aperçu démo',
      workout: 'Séance enregistrée en aperçu démo',
      weight: 'Pesée enregistrée en aperçu démo',
    };
    if (activeDialog) {
      addToast({
        title: labelMap[activeDialog],
        description:
          'La persistance base de données Prisma sera branchée aux Sprints 2 à 6.',
        variant: 'success',
      });
    }
    setActiveDialog(null);
  };

  return (
    <div className="space-y-6">
      {/* Bannière transparence données fictives */}
      <div
        role="note"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-low px-4 py-2.5 text-xs text-muted"
      >
        <span className="flex items-center gap-2">
          <Info className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-body">
              Aperçu Sprint 1 — Données de démonstration fictives et cohérentes.
            </strong>{' '}
            La base SQLite/Prisma sera connectée au Sprint 2.
          </span>
        </span>
        <Badge variant="neutral">UI Vitality Core</Badge>
      </div>

      {/* Salutation & Actions Rapides */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" dot>
              <Flame className="h-3.5 w-3.5 text-tertiary-accent" aria-hidden="true" />
              Série {initialData.streakDays} j
            </Badge>
            <span className="text-xs font-medium text-muted">
              Tableau de bord — Résumé du {initialData.dateLabel}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Bonjour {initialData.userName}
          </h1>
          <p className="text-sm text-muted">
            Vous êtes sur une série de{' '}
            <strong className="font-semibold text-primary">
              {initialData.streakDays} jours consécutifs
            </strong>
            . Votre équilibre nutritionnel reste stable.
          </p>
        </div>

        {/* Actions rapides : pills sur desktop, grille 4 colonnes sur mobile */}
        <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickDialog('meal')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full bg-primary px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-primary shadow-subtle hover:bg-primary-hover active:scale-95 transition-all cursor-pointer"
          >
            <Utensils className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>+ Repas</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddWater(250)}
            data-testid="quick-add-water-hero"
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card sm:bg-secondary-container/60 px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-secondary hover:bg-secondary-container active:scale-95 transition-all cursor-pointer"
          >
            <Droplets className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>+ Eau</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickDialog('workout')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card sm:bg-surface-high px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-body hover:bg-surface-highest active:scale-95 transition-all cursor-pointer"
          >
            <Dumbbell className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>+ Séance</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickDialog('weight')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card sm:bg-surface-high px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-tertiary hover:bg-surface-highest active:scale-95 transition-all cursor-pointer"
          >
            <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>+ Poids</span>
          </button>
        </div>
      </section>

      {/* Grille principale 12 colonnes (8 colonnes gauche + 4 colonnes droite sur desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE PRINCIPALE (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* 1. Bilan Énergétique & Macronutriments */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Bilan Énergétique &amp; Macronutriments</CardTitle>
                  <CardDescription>
                    Total calculé depuis vos repas validés du jour
                  </CardDescription>
                </div>
              </div>
              <Badge variant="primary" dot data-testid="calorie-quota-badge">
                {caloriePct}% du quota
              </Badge>
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Jauge circulaire */}
              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-surface-low p-5">
                <div className="relative h-44 w-44 flex items-center justify-center">
                  <svg
                    className="h-full w-full -rotate-90"
                    viewBox="0 0 160 160"
                    aria-hidden="true"
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r="68"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="12"
                      className="text-surface-highest"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="68"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="text-primary transition-all duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Consommées
                    </span>
                    <span
                      data-testid="calories-consumed"
                      className="metric-numeral text-3xl font-extrabold text-body mt-0.5"
                    >
                      {formatFrenchInt(mealSummary.calories)}
                    </span>
                    <span className="text-xs font-medium text-muted">
                      / {formatFrenchInt(initialData.calorieTarget)} kcal
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-line px-3 py-1 text-xs font-bold text-primary shadow-subtle">
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reste : {formatFrenchInt(remainingCalories)} kcal</span>
                  </span>
                </div>
              </div>

              {/* Barres des 3 macronutriments */}
              <div className="md:col-span-7 flex flex-col gap-3.5">
                {/* Protéines */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-primary-accent" />
                      <span className="font-semibold text-body">Protéines</span>
                      <span className="text-xs text-muted">{proteinPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span className="text-primary font-bold">
                        {mealSummary.proteinG} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {initialData.macroTargets.proteinG} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={mealSummary.proteinG}
                    max={initialData.macroTargets.proteinG}
                    label="Progression protéines"
                    variant="primary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1 text-primary font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Rythme régulier
                    </span>
                    <span>
                      Reste{' '}
                      {Math.max(
                        0,
                        initialData.macroTargets.proteinG - mealSummary.proteinG
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>

                {/* Glucides */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-tertiary-accent" />
                      <span className="font-semibold text-body">Glucides</span>
                      <span className="text-xs text-muted">{carbsPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span className="text-tertiary font-bold">
                        {mealSummary.carbsG} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {initialData.macroTargets.carbsG} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={mealSummary.carbsG}
                    max={initialData.macroTargets.carbsG}
                    label="Progression glucides"
                    variant="tertiary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="text-tertiary font-medium">
                      Énergie équilibrée
                    </span>
                    <span>
                      Reste{' '}
                      {Math.max(
                        0,
                        initialData.macroTargets.carbsG - mealSummary.carbsG
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>

                {/* Lipides */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-secondary-accent" />
                      <span className="font-semibold text-body">Lipides</span>
                      <span className="text-xs text-muted">{fatPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span className="text-secondary font-bold">
                        {mealSummary.fatG} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {initialData.macroTargets.fatG} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={mealSummary.fatG}
                    max={initialData.macroTargets.fatG}
                    label="Progression lipides"
                    variant="secondary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="text-secondary font-medium">
                      Apport maîtrisé
                    </span>
                    <span>
                      Reste{' '}
                      {Math.max(
                        0,
                        initialData.macroTargets.fatG - mealSummary.fatG
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Repas de la journée */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
                  <Utensils className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Repas de la journée</CardTitle>
                  <CardDescription>
                    {mealSummary.loggedCount} repas validés sur{' '}
                    {mealSummary.totalCount} prévus
                  </CardDescription>
                </div>
              </div>
              <Link
                href="/meals"
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <span>Ouvrir le journal</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {meals.map((meal) => {
                const isLogged = meal.status === 'logged';
                return (
                  <article
                    key={meal.id}
                    className={cn(
                      'flex flex-col justify-between rounded-xl border p-3.5 transition-colors',
                      isLogged
                        ? 'border-line-subtle bg-surface-low hover:border-line'
                        : 'border-dashed border-line-strong bg-surface-high/60'
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {meal.timeLabel}
                        </span>
                        {isLogged ? (
                          <Badge variant="primary">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Validé
                          </Badge>
                        ) : (
                          <Badge variant="tertiary">En attente</Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-body">{meal.slot}</h3>
                      <p className="mt-1 text-xs text-muted line-clamp-2">
                        {meal.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-line-subtle flex items-center justify-between gap-2">
                      <span className="metric-numeral text-xs font-bold text-body">
                        {meal.calories} kcal
                      </span>
                      {isLogged ? (
                        <span className="rounded-md bg-surface-card border border-line-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {meal.proteinG} g P
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleValidateMeal(meal.id)}
                          data-testid={`validate-${meal.id}`}
                          className="h-7 px-3 text-xs"
                        >
                          Valider
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </Card>

          {/* 3. Activité & Entraînement (sans calories brûlées inventées) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tertiary-container text-tertiary-on-container">
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Activité &amp; Entraînement</CardTitle>
                  <CardDescription>
                    Séance terminée à {initialData.workout.completedAt} ce matin
                  </CardDescription>
                </div>
              </div>
              <Badge variant="primary">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Complété
              </Badge>
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Carte séance du jour */}
              <div className="md:col-span-7 rounded-2xl border border-line-subtle bg-surface-low p-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge variant="neutral">{initialData.workout.category}</Badge>
                    <span className="text-xs text-muted">Ce matin</span>
                  </div>
                  <h3 className="text-base font-bold text-body">
                    {initialData.workout.title}
                  </h3>
                  <p className="text-xs text-muted mt-1">
                    {initialData.workout.exercisesPreview}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                    <span className="block text-[11px] text-muted">Durée</span>
                    <span className="metric-numeral text-sm font-bold text-body">
                      {initialData.workout.durationMin} min
                    </span>
                  </div>
                  <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                    <span className="block text-[11px] text-muted">Exercices</span>
                    <span className="metric-numeral text-sm font-bold text-primary">
                      {initialData.workout.exerciseCount}
                    </span>
                  </div>
                  <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                    <span className="block text-[11px] text-muted">Volume</span>
                    <span className="metric-numeral text-sm font-bold text-body">
                      {initialData.workout.totalSets} séries
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Dépense calorique non estimée
                  </span>
                  <Link
                    href="/workouts"
                    className="font-bold text-primary hover:underline"
                  >
                    Voir les séances →
                  </Link>
                </div>
              </div>

              {/* Objectif hebdomadaire séances */}
              <div className="md:col-span-5 rounded-2xl border border-line-subtle bg-surface-low p-4 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-body">
                    Objectif hebdomadaire
                  </span>
                  <span className="text-xs font-bold text-primary">
                    {Math.round(
                      (initialData.workout.weeklyCompleted /
                        initialData.workout.weeklyTarget) *
                        100
                    )}
                    %
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="metric-numeral text-3xl font-extrabold text-body">
                      {initialData.workout.weeklyCompleted}
                    </span>
                    <span className="text-sm text-muted">
                      / {initialData.workout.weeklyTarget} séances
                    </span>
                  </div>
                  <Progress
                    value={initialData.workout.weeklyCompleted}
                    max={initialData.workout.weeklyTarget}
                    label="Objectif hebdomadaire d'entraînements"
                    variant="primary"
                    className="mt-3"
                  />
                </div>

                <div className="grid grid-cols-7 gap-1.5 pt-1" aria-label="Activité par jour de la semaine">
                  {[
                    { day: 'L', done: true },
                    { day: 'M', done: true },
                    { day: 'M', done: false },
                    { day: 'J', done: true },
                    { day: 'V', done: false },
                    { day: 'S', done: false },
                    { day: 'D', done: false },
                  ].map((item, idx) => (
                    <div key={`${item.day}-${idx}`} className="flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          'h-6 w-full rounded-md',
                          item.done ? 'bg-primary-accent' : 'bg-surface-highest'
                        )}
                      />
                      <span className="text-[10px] font-semibold text-muted">
                        {item.day}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* COLONNE LATÉRALE DROITE (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* 4. Hydratation */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
                  <Droplets className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Hydratation</CardTitle>
                  <CardDescription>
                    Objectif {formatLiters(initialData.hydrationTargetMl)} Litres
                  </CardDescription>
                </div>
              </div>
              <span
                data-testid="water-percentage"
                className="metric-numeral text-sm font-extrabold text-secondary"
              >
                {waterPct}%
              </span>
            </CardHeader>

            <div className="rounded-2xl bg-surface-low p-4 space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Consommé
                </span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    data-testid="water-total-liters"
                    className="metric-numeral text-3xl font-extrabold text-secondary"
                  >
                    {formatLiters(totalWaterMl)}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    / {formatLiters(initialData.hydrationTargetMl)} L
                  </span>
                </div>
                <p className="text-xs text-muted mt-1">
                  {waterRemainingMl > 0
                    ? `Encore ${formatFrenchInt(waterRemainingMl)} ml pour atteindre la cible`
                    : 'Objectif quotidien atteint !'}
                </p>
              </div>
              <Progress
                value={totalWaterMl}
                max={initialData.hydrationTargetMl}
                label="Progression hydratation quotidienne"
                variant="secondary"
                size="lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleAddWater(250)}
                data-testid="add-water-250"
                className="w-full text-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                250 ml
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleAddWater(500)}
                data-testid="add-water-500"
                className="w-full text-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                500 ml
              </Button>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-subtle">
                  Historique du jour
                </h3>
                <Link
                  href="/water"
                  className="text-xs font-semibold text-secondary hover:underline"
                >
                  Détails
                </Link>
              </div>
              <ul className="space-y-2">
                {hydrationLogs.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-surface-low/80 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-secondary-accent shrink-0" />
                      <span className="font-medium text-body truncate">
                        {entry.label}
                      </span>
                    </span>
                    <span className="shrink-0 flex items-center gap-2">
                      <strong className="metric-numeral font-bold text-secondary">
                        {entry.amountMl} ml
                      </strong>
                      <span className="text-subtle">{entry.time}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          {/* 5. Poids & Mesures */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Poids &amp; Mesures</CardTitle>
                  <CardDescription>
                    {initialData.weight.lastMeasuredLabel}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="primary">
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                {initialData.weight.deltaWeekKg.toFixed(1).replace('.', ',')} kg
              </Badge>
            </CardHeader>

            <div className="flex items-end justify-between gap-4 mb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  Dernière pesée
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="metric-numeral text-3xl font-extrabold text-body">
                    {initialData.weight.latestKg.toFixed(1).replace('.', ',')}
                  </span>
                  <span className="text-sm font-medium text-muted">kg</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  Cible fixée
                </span>
                <div className="flex items-baseline justify-end gap-1 mt-0.5">
                  <span className="metric-numeral text-2xl font-bold text-primary">
                    {initialData.weight.targetKg.toFixed(1).replace('.', ',')}
                  </span>
                  <span className="text-xs font-medium text-muted">kg</span>
                </div>
              </div>
            </div>

            {/* Mini courbe SVG statique (Recharts sera branché au Sprint 6) */}
            <div className="rounded-xl bg-surface-low p-3 mb-4">
              <div className="flex items-center justify-between text-[11px] mb-2">
                <span className="font-medium text-muted">Tendance 30 jours</span>
                <span className="font-bold text-primary">
                  -{weightLostSoFar.toFixed(1).replace('.', ',')} kg atteints
                </span>
              </div>
              <svg
                viewBox="0 0 240 60"
                className="w-full h-14 overflow-visible"
                role="img"
                aria-label="Tendance visuelle fictive du poids sur 30 jours"
              >
                <defs>
                  <linearGradient id="weightArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 10 L34 17 L68 23 L102 27 L136 33 L170 40 L204 45 L240 50 L240 60 L0 60 Z"
                  fill="url(#weightArea)"
                  className="text-primary-accent"
                />
                <path
                  d="M0 10 L34 17 L68 23 L102 27 L136 33 L170 40 L204 45 L240 50"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-primary"
                />
                <circle cx="240" cy="50" r="4" className="fill-primary" />
              </svg>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Progression globale</span>
                <span className="font-bold text-primary">
                  {weightProgressPct}% de l’objectif
                </span>
              </div>
              <Progress
                value={weightProgressPct}
                max={100}
                label="Progression vers l'objectif de poids"
                variant="primary"
              />
              <p className="text-xs text-muted pt-1">
                Encore{' '}
                <strong className="font-semibold text-body">
                  {weightRemainingKg.toFixed(1).replace('.', ',')} kg
                </strong>{' '}
                pour atteindre la cible.
              </p>
            </div>
          </Card>

          {/* 6. Carte repère produit */}
          <Card
            padding="md"
            className="bg-surface-high/60 border-line-subtle"
            elevated={false}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-tertiary-container text-tertiary-on-container">
                <Info className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
                  Feuille de route NutriFit
                </p>
                <p className="text-sm font-bold text-body">
                  Système prêt pour la base Prisma
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Toutes les pages de navigation sont accessibles. Les calculs
                  nutritionnels déterministes et la persistance SQLite/Turso
                  seront activés dès les Sprints 2 et 3.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Dialog d'aperçu d'action rapide */}
      <Dialog
        open={activeDialog !== null}
        onClose={() => setActiveDialog(null)}
        title={
          activeDialog === 'meal'
            ? 'Enregistrer un repas (aperçu)'
            : activeDialog === 'workout'
              ? 'Enregistrer une séance (aperçu)'
              : 'Enregistrer une pesée (aperçu)'
        }
        description="Formulaire de démonstration Sprint 1 utilisant les composants UI de base."
        footer={
          <>
            <Button variant="ghost" onClick={() => setActiveDialog(null)}>
              Annuler
            </Button>
            <Button type="submit" form="quick-log-demo-form">
              Simuler l’ajout
            </Button>
          </>
        }
      >
        <form
          id="quick-log-demo-form"
          onSubmit={handleQuickDialogSubmit}
          className="space-y-4"
        >
          {activeDialog === 'meal' && (
            <>
              <Select
                label="Catégorie de repas"
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                options={[
                  { value: 'Petit-déjeuner', label: 'Petit-déjeuner' },
                  { value: 'Déjeuner', label: 'Déjeuner' },
                  { value: 'Collation', label: 'Collation' },
                  { value: 'Dîner', label: 'Dîner' },
                ]}
              />
              <Input
                label="Nom de l’aliment ou du plat"
                placeholder="Ex. Skyr nature 0% & flocons d'avoine"
                value={quickLabel}
                onChange={(e) => setQuickLabel(e.target.value)}
                required
              />
              <Input
                label="Quantité (g)"
                type="number"
                min={1}
                placeholder="Ex. 150"
                value={quickValue}
                onChange={(e) => setQuickValue(e.target.value)}
                helperText="Les calories et macros seront calculées côté serveur au Sprint 3."
                required
              />
            </>
          )}

          {activeDialog === 'workout' && (
            <>
              <Select
                label="Type d’entraînement"
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                options={[
                  { value: 'Musculation', label: 'Musculation' },
                  { value: 'Cardio', label: 'Cardio' },
                  { value: 'Mobilité', label: 'Mobilité / Étirements' },
                ]}
              />
              <Input
                label="Titre de la séance"
                placeholder="Ex. Haut du corps — Force"
                value={quickLabel}
                onChange={(e) => setQuickLabel(e.target.value)}
                required
              />
              <Input
                label="Durée (minutes)"
                type="number"
                min={1}
                placeholder="Ex. 45"
                value={quickValue}
                onChange={(e) => setQuickValue(e.target.value)}
                required
              />
            </>
          )}

          {activeDialog === 'weight' && (
            <>
              <Input
                label="Poids mesuré (kg)"
                type="number"
                step="0.1"
                min={20}
                max={300}
                placeholder="Ex. 74.0"
                value={quickValue}
                onChange={(e) => setQuickValue(e.target.value)}
                required
              />
              <Input
                label="Note optionnelle"
                placeholder="Ex. À jeun le matin"
                value={quickLabel}
                onChange={(e) => setQuickLabel(e.target.value)}
              />
            </>
          )}
        </form>
      </Dialog>
    </div>
  );
}
